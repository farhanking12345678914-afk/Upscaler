import { GoogleGenAI } from "@google/genai";
import { UpscaleFactor, OutputFormat } from "../types";

// Helper to convert Blob/File to Base64
export const fileToBase64 = (file: File | Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data url prefix (e.g. "data:image/jpeg;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

interface UpscaleParams {
  base64Image: string;
  mimeType: string;
  factor: UpscaleFactor;
  enhanceFaces: boolean;
  fixNoise: boolean;
}

export const processImageWithGemini = async (params: UpscaleParams): Promise<string> => {
  try {
    // We create a new instance every time to ensure we catch the latest API Key if it changed
    // In a real app, you might cache this, but for the required key selection flow, this is safer.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Determine target size string for the model
    // Gemini 3 Pro Image Preview supports '1K', '2K', '4K'.
    // We map 2x -> 2K, 4x -> 4K, 8x -> 4K (plus prompt engineering for detail)
    let imageSize = '1K';
    if (params.factor === UpscaleFactor.X2) imageSize = '2K';
    if (params.factor === UpscaleFactor.X4 || params.factor === UpscaleFactor.X8) imageSize = '4K';

    // Construct the prompt
    let promptText = `Upscale this image to high resolution (${params.factor}). 
    Strictly preserve the original subject identity, composition, and colors. 
    Do not hallucinate new objects. 
    Focus on restoring texture details, sharpening edges, and removing compression artifacts.`;

    if (params.enhanceFaces) {
      promptText += " Significantly enhance facial details, eyes, and skin texture for a realistic look.";
    }
    
    if (params.fixNoise) {
      promptText += " Apply advanced denoising to remove grain while keeping structural details.";
    }

    if (params.factor === UpscaleFactor.X8) {
      promptText += " Target ultra-high definition (8K style) clarity and micro-detail recovery.";
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [
          {
            text: promptText,
          },
          {
            inlineData: {
              data: params.base64Image,
              mimeType: params.mimeType,
            },
          },
        ],
      },
      config: {
        imageConfig: {
          imageSize: imageSize as any, 
          // Default aspect ratio 1:1, but strictly we want to match input. 
          // The API might crop if we don't handle AR. 
          // Currently 3-pro-image-preview supports specific ARs. 
          // For a general upscaler, we let the model infer or default. 
          // We'll stick to model defaults for stability in this demo.
        },
      },
    });

    // Extract image from response
    // The response might contain candidates with parts.
    const parts = response.candidates?.[0]?.content?.parts;
    if (!parts) {
      throw new Error("No content generated from AI model.");
    }

    let resultBase64 = '';

    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        resultBase64 = part.inlineData.data;
        break;
      }
    }

    if (!resultBase64) {
      throw new Error("AI generated a text response instead of an image. Try adjusting the image.");
    }

    return resultBase64;

  } catch (error: any) {
    console.error("Gemini Upscale Error:", error);
    throw new Error(error.message || "Failed to process image with AI.");
  }
};
