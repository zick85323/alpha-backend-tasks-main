import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CandidateDocument } from '../entities/candidate-document.entity';
import { CandidateSummary } from '../entities/candidate-summary.entity';
import { LlmModule } from '../llm/llm.module';
import { QueueService } from './queue.service';
import { SummaryWorker } from './summary-worker';

@Module({
  imports: [
    TypeOrmModule.forFeature([CandidateDocument, CandidateSummary]),
    LlmModule,
  ],
  providers: [QueueService, SummaryWorker],
  exports: [QueueService, SummaryWorker],
})
export class QueueModule implements OnModuleInit {
  constructor(
    private readonly queueService: QueueService,
    private readonly summaryWorker: SummaryWorker,
  ) {}

  onModuleInit() {
    // Register the summary worker to process 'generate-candidate-summary' jobs
    this.queueService.registerProcessor('generate-candidate-summary', (job) =>
      this.summaryWorker.processSummaryJob({ data: job.payload }),
    );
  }
}
