import { ApiProperty } from '@nestjs/swagger';
import { CandidateSummaryStatus } from '../entities/candidate-summary.entity';

export class CandidateSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  candidateId!: string;

  @ApiProperty()
  status!: CandidateSummaryStatus;

  @ApiProperty({ nullable: true })
  score!: number | null;

  @ApiProperty({ nullable: true })
  strengths!: string | null;

  @ApiProperty({ nullable: true })
  concerns!: string | null;

  @ApiProperty({ nullable: true })
  summary!: string | null;

  @ApiProperty({ nullable: true })
  recommendedDecision!: string | null;

  @ApiProperty({ nullable: true })
  provider!: string | null;

  @ApiProperty({ nullable: true })
  promptVersion!: string | null;

  @ApiProperty({ nullable: true })
  errorMessage!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}