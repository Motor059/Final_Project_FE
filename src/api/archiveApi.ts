import { api } from '@/api/axios';
import type { ApiResponse } from '@/api/api';

export type ArchiveCompanyType =
  | 'BIG_TECH_SW'
  | 'SERVICE'
  | 'FINANCE_IT';

export type ArchiveStage = 'TECHNICAL' | 'PERSONALITY';
export type ArchiveFormat = 'QA' | 'PT';
export type ArchiveSort = 'LATEST' | 'POPULAR';

export type ArchiveReportReason =
  | 'FALSE_INFO'
  | 'AD'
  | 'INAPPROPRIATE'
  | 'COPIED'
  | 'NDA_VIOLATION';

export interface ArchiveCompany {
  companyId: number;
  name: string;
}

export interface ArchiveQuestionDto {
  questionId: number;
  content: string;
  likeCount: number;
  liked: boolean;
}

export interface ArchiveCardDto {
  archiveId: number;
  company: ArchiveCompany;
  companyType: ArchiveCompanyType;
  stage: ArchiveStage;
  format: ArchiveFormat;
  jobRole: string | null;
  interviewedOn: string;
  memo: string | null;
  likeCount: number;
  mine: boolean;
  reported: boolean;
  questions: ArchiveQuestionDto[];
}

export interface CursorParams {
  cursor?: string;
  size?: number;
}

export interface CursorResponse {
  nextCursor: string | null;
  hasNext: boolean;
}

export interface ArchiveSearchParams extends CursorParams {
  companyId?: number;
  companyType?: ArchiveCompanyType;
  stage?: ArchiveStage;
  format?: ArchiveFormat;
  jobRole?: string;
  sort?: ArchiveSort;
}

export interface ArchiveListResponse extends CursorResponse {
  archives: ArchiveCardDto[];
}

export interface ArchiveCreateRequest {
  companyId?: number;
  companyName?: string;
  companyType: ArchiveCompanyType;
  stage: ArchiveStage;
  format: ArchiveFormat;
  jobRole?: string;
  interviewedOn: string;
  memo?: string;
  questions: string[];
  firsthandConfirmed: boolean;
}

export interface ArchiveCreateResponse {
  archiveId: number;
  companyId: number;
  companyName: string;
  companyCreated: boolean;
  questionIds: number[];
}

export interface ArchiveLikeResponse {
  questionId: number;
  liked: boolean;
  likeCount: number;
  archiveLikeCount: number;
}

export interface ArchiveCompanyItem extends ArchiveCompany {
  questionCount: number;
  latestInterviewedOn: string;
}

export interface ArchiveCompanyListResponse extends CursorResponse {
  companies: ArchiveCompanyItem[];
}

export interface CompanySearchItem extends ArchiveCompany {
  matchedAlias: string | null;
  source: 'DART' | 'USER';
  questionCount: number;
}

export interface CompanySearchResponse {
  companies: CompanySearchItem[];
}

export interface MyArchiveItem {
  archiveId: number;
  company: ArchiveCompany;
  stage: ArchiveStage;
  format: ArchiveFormat;
  interviewedOn: string;
  createdAt: string;
  status: 'VISIBLE' | 'HIDDEN';
  questions: ArchiveQuestionDto[];
}

export interface MyArchiveListResponse extends CursorResponse {
  totalQuestions: number;
  archives: MyArchiveItem[];
}

export interface LikedQuestionItem extends ArchiveQuestionDto {
  archiveId: number;
  company: ArchiveCompany;
  companyType: ArchiveCompanyType;
  stage: ArchiveStage;
  format: ArchiveFormat;
  jobRole: string | null;
  interviewedOn: string;
  mine: boolean;
}

export interface LikedQuestionListResponse extends CursorResponse {
  totalCount: number;
  questions: LikedQuestionItem[];
}

const BASE_URL = '/api/v1/archives';

function unwrap<T>(response: ApiResponse<T>): T {
  if (response.data == null) {
    throw new Error('서버 응답을 확인하지 못했습니다.');
  }
  return response.data;
}

export const archiveApi = {
  // 1. 면접 기록 등록
  async createArchive(
    request: ArchiveCreateRequest
  ): Promise<ArchiveCreateResponse> {
    const response = await api.post<ApiResponse<ArchiveCreateResponse>>(
      BASE_URL,
      request
    );
    return unwrap(response.data);
  },

  // 2. 면접 기록 목록 조회
  async getArchives(
    params: ArchiveSearchParams = {},
    signal?: AbortSignal
  ): Promise<ArchiveListResponse> {
    const response = await api.get<ApiResponse<ArchiveListResponse>>(
      BASE_URL,
      { params, signal }
    );
    return unwrap(response.data);
  },

  // 3. 기업별 질문 수 조회
  async getCompanies(
    params: CursorParams & {
      companyType?: ArchiveCompanyType;
    } = {},
    signal?: AbortSignal
  ): Promise<ArchiveCompanyListResponse> {
    const response = await api.get<ApiResponse<ArchiveCompanyListResponse>>(
      `${BASE_URL}/companies`,
      { params, signal }
    );
    return unwrap(response.data);
  },

  // 4. 면접 기록 삭제
  async deleteArchive(archiveId: number): Promise<void> {
    await api.delete(`${BASE_URL}/${archiveId}`);
  },

  // 5. 면접 기록 신고
  async reportArchive(
    archiveId: number,
    reason: ArchiveReportReason
  ): Promise<void> {
    await api.post(`${BASE_URL}/${archiveId}/reports`, {
      reason,
    });
  },

  // 6. 질문 좋아요
  async likeQuestion(
    questionId: number
  ): Promise<ArchiveLikeResponse> {
    const response = await api.post<ApiResponse<ArchiveLikeResponse>>(
      `${BASE_URL}/questions/${questionId}/like`
    );
    return unwrap(response.data);
  },

  // 7. 질문 좋아요 취소
  async unlikeQuestion(
    questionId: number
  ): Promise<ArchiveLikeResponse> {
    const response = await api.delete<ApiResponse<ArchiveLikeResponse>>(
      `${BASE_URL}/questions/${questionId}/like`
    );
    return unwrap(response.data);
  },

  // 8. 내가 등록한 면접 기록 조회
  async getMyArchives(
    params: CursorParams = {},
    signal?: AbortSignal
  ): Promise<MyArchiveListResponse> {
    const response = await api.get<ApiResponse<MyArchiveListResponse>>(
      `${BASE_URL}/me`,
      { params, signal }
    );
    return unwrap(response.data);
  },

  // 9. 좋아요한 질문 조회
  async getLikedQuestions(
    params: CursorParams = {},
    signal?: AbortSignal
  ): Promise<LikedQuestionListResponse> {
    const response = await api.get<ApiResponse<LikedQuestionListResponse>>(
      `${BASE_URL}/questions/liked`,
      { params, signal }
    );
    return unwrap(response.data);
  },

  // 10. 기업명 자동완성
  async searchCompanies(
    q: string,
    signal?: AbortSignal,
    size?: number
  ): Promise<CompanySearchResponse> {
    const response = await api.get<ApiResponse<CompanySearchResponse>>(
      '/api/v1/companies',
      {
        params: { q, size },
        signal,
      }
    );
    return unwrap(response.data);
  },
};
