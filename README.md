# Nano Banana CLI

A command-line interface for generating AI images using the Nano Banana image generation service.

## Features

- **Text-to-Image Generation** - Create images from natural language descriptions
- **Custom Dimensions** - Specify exact image size in pixels
- **Transparent PNG Support** - Generate images with transparent backgrounds
- **Background Control** - Set solid background colors when needed

## Installation

```bash
npm install -g nbcli
```

## Usage

```bash
nanobanana <prompt> [options] <output-file>
```

### Basic Example

```bash
nanobanana "a picture of a goat" image.png
```

Generates an image based on the prompt and saves it to `image.png`.

### Custom Size

```bash
nanobanana "a mountain landscape at sunset" --size 1920x1080 wallpaper.png
```

Creates a 1920x1080 pixel image.

### Transparent Background

```bash
nanobanana "a red apple" --transparent apple.png
```

Generates an image with automatic background removal, producing a transparent PNG.

### Solid Background Color

```bash
nanobanana "a coffee cup" --background white product.png
```

Creates an image with a white background.

## Options

| Option | Description |
|--------|-------------|
| `--size <WxH>` | Set image dimensions (e.g., `512x512`, `1920x1080`) |
| `--transparent` | Generate a transparent PNG with background removal |
| `--background <color>` | Set background color (`white`, `black`, `green`, etc.) |

## Examples

### Product Photography Style

```bash
nanobanana "professional product photo of wireless headphones" --background white --size 800x800 headphones.png
```

### Game Assets

```bash
nanobanana "pixel art treasure chest, top-down view" --transparent --size 64x64 chest.png
```

### Social Media Graphics

```bash
nanobanana "abstract gradient background, purple and blue" --size 1080x1920 story-bg.png
```

### Icons and Logos

```bash
nanobanana "minimalist geometric fox logo" --transparent --size 512x512 logo.png
```

## Tips

- **Be descriptive** - More detailed prompts generally produce better results
- **Specify style** - Include art style keywords like "watercolor", "photorealistic", "pixel art"
- **Use transparent** - Best for assets that need to be composited onto other images
- **Square sizes** - Many AI models work best with square aspect ratios (512x512, 1024x1024)

## License

MIT
