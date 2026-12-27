import {Config} from '@remotion/cli/config';
// Frames are 270x480 PNGs (pixel-exact); render.sh upscales x4 with nearest-neighbour.
Config.setVideoImageFormat('png');
