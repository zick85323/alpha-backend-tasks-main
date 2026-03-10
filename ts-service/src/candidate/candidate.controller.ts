import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards, NotFoundException } from '@nestjs/common';

import { CurrentUser } from '../auth/auth-user.decorator';
import { AuthUser } from '../auth/auth.types';
import { FakeAuthGuard } from '../auth/fake-auth.guard';
import { CreateCandidateDocumentDto } from './dto/create-candidate-document.dto';
import { CandidateService } from './candidate.service';
import { CandidateSummaryResponseDto } from './dto/candidate-summary-response.dto';

@Controller('candidates')
@UseGuards(FakeAuthGuard)
export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  @Post(':candidateId/documents')
  async uploadDocument(
    @Param('candidateId') candidateId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCandidateDocumentDto,
  ) {
    return this.candidateService.createDocument(candidateId, dto, user.workspaceId);
  }

  @Post(':candidateId/summaries/generate')
  @HttpCode(202)
  async generateSummary(
    @Param('candidateId') candidateId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.candidateService.requestSummaryGeneration(candidateId, user);
  }

  @Get(':candidateId/summaries')
  async listSummaries(
    @Param('candidateId') candidateId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<CandidateSummaryResponseDto[]> {
    return this.candidateService.getSummaries(candidateId, user.workspaceId);
  }

  @Get(':candidateId/summaries/:summaryId')
  async getSummary(
    @Param('candidateId') candidateId: string,
    @Param('summaryId') summaryId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<CandidateSummaryResponseDto> {
    const summary = await this.candidateService.getSummary(summaryId, user.workspaceId);
    if (summary.candidateId !== candidateId) {
      throw new NotFoundException('Summary not found');
    }
    return summary;
  }
}