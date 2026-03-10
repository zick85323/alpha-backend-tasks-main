import { IsIn, IsString, MaxLength } from 'class-validator';

export class CreateCandidateDocumentDto {
  @IsString()
  @IsIn(['resume', 'cover-letter', 'portfolio', 'references'])
  documentType!: string;

  @IsString()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  rawText!: string;
}