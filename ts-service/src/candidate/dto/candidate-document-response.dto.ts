import { ApiProperty } from '@nestjs/swagger';

export class CandidateDocumentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  candidateId!: string;

  @ApiProperty()
  documentType!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  storageKey!: string;

  @ApiProperty()
  uploadedAt!: Date;
}