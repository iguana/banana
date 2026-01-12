#!/usr/bin/env node

import { GoogleGenAI } from "@google/genai";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { removeBackground } from "@imgly/background-removal-node";

const MODELS = {
  default: "gemini-2.5-flash-image",
  pro: "gemini-3-pro-image-preview",
};

function printUsage() {
  console.log(`
Usage: nanobanana <prompt> [options] <output-file>

Generate AI images using the Nano Banana image generation service.

Options:
  --size <WxH>         Set image dimensions (e.g., 512x512, 1920x1080)
  --transparent        Generate a transparent PNG with background removal
  --background <color> Set background color (white, black, green, etc.)
  --model <name>       Model to use: default or pro (default: default)
  --help, -h           Show this help message

Examples:
  nanobanana "a picture of a goat" image.png
  nanobanana "a mountain landscape" --size 1920x1080 wallpaper.png
  nanobanana "a red apple" --transparent apple.png
  nanobanana "a coffee cup" --background white product.png

Environment:
  GEMINI_API_KEY       Required. Your Google Gemini API key.
`);
}

function parseArgs(args) {
  const result = {
    prompt: null,
    outputFile: null,
    size: null,
    transparent: false,
    background: null,
    model: "default",
  };

  const positional = [];
  let i = 0;

  while (i < args.length) {
    const arg = args[i];

    if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    } else if (arg === "--size") {
      i++;
      if (!args[i]) {
        console.error("Error: --size requires a value (e.g., 512x512)");
        process.exit(1);
      }
      result.size = args[i];
    } else if (arg === "--transparent") {
      result.transparent = true;
    } else if (arg === "--background") {
      i++;
      if (!args[i]) {
        console.error("Error: --background requires a color value");
        process.exit(1);
      }
      result.background = args[i];
    } else if (arg === "--model") {
      i++;
      if (!args[i] || !MODELS[args[i]]) {
        console.error("Error: --model must be 'default' or 'pro'");
        process.exit(1);
      }
      result.model = args[i];
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    } else {
      console.error(`Error: Unknown option: ${arg}`);
      process.exit(1);
    }

    i++;
  }

  if (positional.length < 2) {
    console.error("Error: Both <prompt> and <output-file> are required");
    printUsage();
    process.exit(1);
  }

  result.prompt = positional[0];
  result.outputFile = positional[positional.length - 1];

  return result;
}

function parseSize(sizeStr) {
  if (!sizeStr) return null;

  const match = sizeStr.match(/^(\d+)x(\d+)$/i);
  if (!match) {
    console.error(`Error: Invalid size format: ${sizeStr}. Use WxH (e.g., 512x512)`);
    process.exit(1);
  }

  return {
    width: parseInt(match[1], 10),
    height: parseInt(match[2], 10),
  };
}

function calculateAspectRatio(width, height) {
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  const w = width / divisor;
  const h = height / divisor;

  // Map to supported aspect ratios
  const supportedRatios = [
    { ratio: "1:1", value: 1 },
    { ratio: "2:3", value: 2 / 3 },
    { ratio: "3:2", value: 3 / 2 },
    { ratio: "3:4", value: 3 / 4 },
    { ratio: "4:3", value: 4 / 3 },
    { ratio: "4:5", value: 4 / 5 },
    { ratio: "5:4", value: 5 / 4 },
    { ratio: "9:16", value: 9 / 16 },
    { ratio: "16:9", value: 16 / 9 },
    { ratio: "21:9", value: 21 / 9 },
  ];

  const targetRatio = width / height;
  let closest = supportedRatios[0];
  let minDiff = Math.abs(targetRatio - closest.value);

  for (const r of supportedRatios) {
    const diff = Math.abs(targetRatio - r.value);
    if (diff < minDiff) {
      minDiff = diff;
      closest = r;
    }
  }

  return closest.ratio;
}

function determineImageSize(width, height, model) {
  if (model !== "pro") {
    return "1K"; // Flash only supports 1K
  }

  const maxDim = Math.max(width, height);
  if (maxDim <= 1024) return "1K";
  if (maxDim <= 2048) return "2K";
  return "4K";
}

function buildPrompt(basePrompt, options) {
  let prompt = basePrompt;

  if (options.transparent) {
    prompt += ". The background must be a solid pure white color (#FFFFFF). Place the subject on a clean white background with no shadows or gradients.";
  } else if (options.background) {
    prompt += `. The background must be a solid ${options.background} color.`;
  }

  return prompt;
}

async function generateImage(options) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable is required");
    console.error("Set it with: export GEMINI_API_KEY=your_api_key");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelName = MODELS[options.model];
  const size = parseSize(options.size);

  const config = {
    responseModalities: ["IMAGE"],
  };

  if (size) {
    const aspectRatio = calculateAspectRatio(size.width, size.height);
    config.imageConfig = {
      aspectRatio,
    };

    if (options.model === "pro") {
      config.imageConfig.imageSize = determineImageSize(size.width, size.height, options.model);
    }
  }

  const prompt = buildPrompt(options.prompt, options);

  console.log(`Generating image with ${modelName}...`);

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config,
    });

    if (!response.candidates || !response.candidates[0]?.content?.parts) {
      console.error("Error: No image generated. The model may have refused the request.");
      process.exit(1);
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        let buffer = Buffer.from(part.inlineData.data, "base64");
        const outputPath = resolve(process.cwd(), options.outputFile);

        if (options.transparent) {
          console.log("Removing background...");
          const blob = new Blob([buffer], { type: "image/png" });
          const resultBlob = await removeBackground(blob);
          buffer = Buffer.from(await resultBlob.arrayBuffer());
        }

        await writeFile(outputPath, buffer);
        console.log(`Image saved to: ${outputPath}`);
        return;
      }
    }

    console.error("Error: No image data in response");
    process.exit(1);
  } catch (error) {
    if (error.message?.includes("API key")) {
      console.error("Error: Invalid API key. Check your GEMINI_API_KEY.");
    } else if (error.message?.includes("quota")) {
      console.error("Error: API quota exceeded. Try again later.");
    } else {
      console.error(`Error: ${error.message}`);
    }
    process.exit(1);
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    printUsage();
    process.exit(1);
  }

  const options = parseArgs(args);
  await generateImage(options);
}

main();
