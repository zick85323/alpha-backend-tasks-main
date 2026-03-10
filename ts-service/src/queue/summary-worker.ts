import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CandidateDocument } from '../entities/candidate-document.entity';
import { CandidateSummary, CandidateSummaryStatus } from '../entities/candidate-summary.entity';
import { QueueService } from './queue.service';
import { SummarizationProvider, SUMMARIZATION_PROVIDER } from '../llm/summarization-provider.interface';

@Injectable()
export class SummaryWorker {
  private readonly logger = new Logger(SummaryWorker.name);

  constructor(
    @InjectRepository(CandidateSummary)
    private readonly summaryRepository: Repository<CandidateSummary>,
    @InjectRepository(CandidateDocument)
    private readonly documentRepository: Repository<CandidateDocument>,
    private readonly queueService: QueueService,
    @Inject(SUMMARIZATION_PROVIDER)
    private readonly summarizationProvider: SummarizationProvider,
  ) {}

  async processSummaryJob(job: { data: { candidateId: string; summaryId: string } }) {
    const { candidateId, summaryId } = job.data;

    this.logger.log(`Processing summary generation for candidate ${candidateId}, summary ${summaryId}`);

    try {
      // Find the summary record
      const summary = await this.summaryRepository.findOne({
        where: { id: summaryId },
      });

      if (!summary) {
        this.logger.warn(`Summary ${summaryId} not found, skipping`);
        return;
      }

      if (summary.status !== CandidateSummaryStatus.PENDING) {
        this.logger.warn(`Summary ${summaryId} is not pending (status: ${summary.status}), skipping`);
        return;
      }

      // Update status to processing (optional but good practice)
      await this.summaryRepository.update(summaryId, {
        status: 'processing' as CandidateSummaryStatus,
        updatedAt: new Date(),
      });

      // Get all documents for the candidate
      const documents = await this.documentRepository.find({
        where: { candidateId },
        order: { uploadedAt: 'ASC' },
      });

      if (documents.length === 0) {
        this.logger.warn(`No documents found for candidate ${candidateId}`);
        await this.summaryRepository.update(summaryId, {
          status: CandidateSummaryStatus.FAILED,
          errorMessage: 'No documents found for candidate',
          updatedAt: new Date(),
        });
        return;
      }

      // Combine document texts with labels
      const documentTexts = documents.map(doc => {
        const label = this.getDocumentLabel(doc.documentType);
        return `${label}: ${doc.rawText}`;
      });

      // Call summarization provider
      const result = await this.summarizationProvider.generateCandidateSummary({
        candidateId,
        documents: documentTexts,
      });

      // Update summary with results
      await this.summaryRepository.update(summaryId, {
        status: CandidateSummaryStatus.COMPLETED,
        score: result.score,
        strengths: result.strengths,
        concerns: result.concerns,
        summary: result.summary,
        recommendedDecision: result.recommendedDecision,
        provider: this.getProviderName(),
        promptVersion: 'v1',
        updatedAt: new Date(),
      });

      this.logger.log(`Successfully completed summary ${summaryId} for candidate ${candidateId}`);

    } catch (error) {
      this.logger.error(`Failed to process summary ${summaryId}: ${error.message}`, error.stack);

      // Update summary with failure status
      await this.summaryRepository.update(summaryId, {
        status: CandidateSummaryStatus.FAILED,
        errorMessage: error.message,
        updatedAt: new Date(),
      });
    }
  }

  private getDocumentLabel(documentType: string): string {
    switch (documentType) {
      case 'resume':
        return 'Resume';
      case 'cover-letter':
        return 'Cover Letter';
      case 'portfolio':
        return 'Portfolio';
      case 'references':
        return 'References';
      default:
        return 'Document';
    }
  }

  private getProviderName(): string {
    // Determine which provider is being used based on the implementation
    if (this.summarizationProvider.constructor.name === 'GeminiSummarizationProvider') {
      return 'gemini';
    }
    return 'fake';
  }