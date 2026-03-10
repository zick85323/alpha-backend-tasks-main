import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { FakeSummarizationProvider } from './fake-summarization.provider';
import { GeminiSummarizationProvider } from './gemini-summarization.provider';
import { SUMMARIZATION_PROVIDER } from './summarization-provider.interface';

@Module({
  imports: [ConfigModule],
  providers: [
    FakeSummarizationProvider,
    GeminiSummarizationProvider,
    {
      provide: SUMMARIZATION_PROVIDER,
      useFactory: (configService: ConfigService) => {
        const useRealLLM = configService.get<string>('USE_REAL_LLM') === 'true';
        const hasGeminiKey = !!configService.get<string>('GEMINI_API_KEY');

        if (useRealLLM && hasGeminiKey) {
          return new GeminiSummarizationProvider(configService);
        }

        return new FakeSummarizationProvider();
      },
      inject: [ConfigService],
    },
  ],
  exports: [SUMMARIZATION_PROVIDER, FakeSummarizationProvider, GeminiSummarizationProvider],
})
export class LlmModule {}
