import { randomUUID } from 'crypto';

import { Injectable, Logger } from '@nestjs/common';

export interface EnqueuedJob<TPayload = unknown> {
  id: string;
  name: string;
  payload: TPayload;
  enqueuedAt: string;
  processed?: boolean;
}

export type JobProcessor<TPayload = unknown> = (job: EnqueuedJob<TPayload>) => Promise<void>;

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  private readonly jobs: EnqueuedJob[] = [];
  private readonly processors = new Map<string, JobProcessor>();

  enqueue<TPayload>(name: string, payload: TPayload): EnqueuedJob<TPayload> {
    const job: EnqueuedJob<TPayload> = {
      id: randomUUID(),
      name,
      payload,
      enqueuedAt: new Date().toISOString(),
      processed: false,
    };

    this.jobs.push(job);
    this.logger.log(`Enqueued job ${job.id} of type ${name}`);

    // Process the job immediately if a processor is registered
    this.processJob(job);

    return job;
  }

  registerProcessor<TPayload>(jobName: string, processor: JobProcessor<TPayload>): void {
    this.processors.set(jobName, processor as JobProcessor);
    this.logger.log(`Registered processor for job type: ${jobName}`);
  }

  private async processJob<TPayload>(job: EnqueuedJob<TPayload>): Promise<void> {
    const processor = this.processors.get(job.name);
    if (!processor) {
      this.logger.warn(`No processor registered for job type: ${job.name}`);
      return;
    }

    try {
      await processor(job);
      job.processed = true;
      this.logger.log(`Successfully processed job ${job.id} of type ${job.name}`);
    } catch (error) {
      this.logger.error(`Failed to process job ${job.id}: ${error.message}`, error.stack);
    }
  }

  getQueuedJobs(): readonly EnqueuedJob[] {
    return this.jobs;
  }

  getPendingJobs(): readonly EnqueuedJob[] {
    return this.jobs.filter(job => !job.processed);
  }
}
