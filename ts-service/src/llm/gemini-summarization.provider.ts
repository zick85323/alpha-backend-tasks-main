import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

import {
  CandidateSummaryInput,
  CandidateSummaryResult,
  SummarizationProvider,
} from './summarization-provider.interface';

@Injectable()
export class GeminiSummarizationProvider implements SummarizationProvider {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required for Gemini provider');
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }

  async generateCandidateSummary(
    input: CandidateSummaryInput,
  ): Promise<CandidateSummaryResult> {
    try {
      // Aggregate document texts
      const documentsText = Array.isArray(input.documents)
        ? input.documents.join('\n\n')
        : input.documents;

      // Build structured prompt for JSON output
      const prompt = `
You are a professional recruiter evaluating a job candidate. Analyze the following documents and provide a structured summary in valid JSON format.

Documents to analyze:
${documentsText}

Output ONLY valid JSON with this exact schema, no extra text or markdown:

{
  "score": number,                  // 0-100 overall fit score based on experience, skills, and qualifications
  "strengths": string,              // Key strengths as bullet points separated by \\n (e.g., "• Strong technical background\\n• Excellent communication skills")
  "concerns": string,               // Potential concerns or areas for development as bullet points or paragraph
  "summary": string,                // 200-300 word professional summary highlighting key qualifications, experience, and fit
  "recommendedDecision": string     // One of: "Strong Hire", "Hire", "No Hire", "Monitor"
}

Guidelines:
- Score should reflect overall candidate quality (0-100)
- Strengths should highlight 2-4 key positive attributes
- Concerns should be constructive and specific
- Summary should be professional and comprehensive
- Recommended decision should be one of the exact options above
- Output must be valid JSON only
`;

      // Generate content with Gemini
      const result = await this.model.generateContent(prompt);
      const responseText = result.response.text();

      // Parse JSON response
      let parsedResult: any;
      try {
        // Clean the response text (remove potential markdown formatting)
        const cleanText = responseText.replace(/```json\s*|\s*```/g, '').trim();
        parsedResult = JSON.parse(cleanText);
      } catch (parseError) {
        throw new Error(`Malformed LLM output: ${responseText.substring(0, 200)}...`);
      }

      // Validate response structure
      this.validateResponse(parsedResult);

      // Convert to expected format
      return {
        score: parsedResult.score,
        strengths: Array.isArray(parsedResult.strengths)
          ? parsedResult.strengths
          : parsedResult.strengths.split('\n').filter((s: string) => s.trim()),
        concerns: Array.isArray(parsedResult.concerns)
          ? parsedResult.concerns
          : parsedResult.concerns.split('\n').filter((s: string) => s.trim()),
        summary: parsedResult.summary,
        recommendedDecision: parsedResult.recommendedDecision as any,
      };

    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Gemini API error: ${error.message}`);
      }
      throw new Error('Unknown error occurred during summarization');
    }
  }

  private validateResponse(result: any): void {
    if (typeof result !== 'object' || result === null) {
      throw new Error('Response is not a valid object');
    }

    if (typeof result.score !== 'number' || result.score < 0 || result.score > 100) {
      throw new Error('Score must be a number between 0 and 100');
    }

    if (typeof result.strengths !== 'string' || !result.strengths.trim()) {
      throw new Error('Strengths must be a non-empty string');
    }

    if (typeof result.concerns !== 'string') {
      throw new Error('Concerns must be a string');
    }

    if (typeof result.summary !== 'string' || result.summary.length < 50) {
      throw new Error('Summary must be a string with at least 50 characters');
    }

    const validDecisions = ['Strong Hire', 'Hire', 'No Hire', 'Monitor'];
    if (!validDecisions.includes(result.recommendedDecision)) {
      throw new Error(`Recommended decision must be one of: ${validDecisions.join(', ')}`);
    }
  }
}