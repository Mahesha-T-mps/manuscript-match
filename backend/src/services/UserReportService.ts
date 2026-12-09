import { PrismaClient } from '@prisma/client';

const PYTHON_API_URL = process.env.SCHOLARFINDER_API_URL || 'http://localhost:8000';

export interface UserReportData {
  id: string;
  userId: string;
  processId: string;
  processTitle: string;
  recommendationsCount: number;
  shortlistedCount: number;
  reviewersCount: number;
  shortlistedAuthors?: Array<{
    name: string;
    email?: string;
    affiliation?: string;
    keywords?: string;
    subject_area?: string;
  }>;
  recommendedAuthors?: Array<{
    name: string;
    email?: string;
    affiliation?: string;
  }>;
  keywords?: string;
  reportDate: Date;
  createdAt: Date;
}

export interface CreateUserReportInput {
  userId: string;
  processId: string;
  processTitle: string;
  recommendationsCount: number;
  shortlistedCount: number;
  reviewersCount: number;
  shortlistedAuthors?: Array<{
    name: string;
    email?: string;
    affiliation?: string;
    keywords?: string;
    subject_area?: string;
  }>;
  recommendedAuthors?: Array<{
    name: string;
    email?: string;
    affiliation?: string;
  }>;
  keywords?: string;
  reportDate?: Date;
}

export interface UserReportFilters {
  userId?: string;
  processId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface UserReportSummary {
  totalProcesses: number;
  totalReviewers: number;
  totalShortlisted: number;
  averageReviewers: number;
  averageShortlisted: number;
  reports: UserReportData[];
}

export class UserReportService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create or update user report for a process
   */
  async createOrUpdateReport(input: CreateUserReportInput): Promise<UserReportData> {
    // Check if report already exists for this process
    const existing = await this.prisma.userReport.findFirst({
      where: {
        processId: input.processId,
      },
    });

    const reportDate = input.reportDate || new Date();

    if (existing) {
      // Parse existing shortlisted authors
      let existingShortlistedAuthors: any[] = [];
      try {
        if (existing.shortlistedAuthors) {
          existingShortlistedAuthors = typeof existing.shortlistedAuthors === 'string'
            ? JSON.parse(existing.shortlistedAuthors)
            : existing.shortlistedAuthors;
        }
      } catch (error) {
        console.error('[createOrUpdateReport] Error parsing existing shortlistedAuthors:', error);
      }

      // Merge new shortlisted authors with existing ones, preserving keywords and subject_area
      let mergedShortlistedAuthors = [...existingShortlistedAuthors];
      
      if (input.shortlistedAuthors && input.shortlistedAuthors.length > 0) {
        console.log(`[createOrUpdateReport] Merging ${input.shortlistedAuthors.length} new authors with ${existingShortlistedAuthors.length} existing authors`);
        
        input.shortlistedAuthors.forEach(newAuthor => {
          // Check if author already exists (by email or name)
          const existingIndex = mergedShortlistedAuthors.findIndex(
            existing => existing.email === newAuthor.email || existing.name === newAuthor.name
          );
          
          if (existingIndex !== -1) {
            // Author exists - update with new data but preserve keywords/subject_area if not provided
            const existing = mergedShortlistedAuthors[existingIndex];
            mergedShortlistedAuthors[existingIndex] = {
              ...existing,
              ...newAuthor,
              // Preserve existing keywords/subject_area if new data doesn't have them
              keywords: newAuthor.keywords || existing.keywords,
              subject_area: newAuthor.subject_area || existing.subject_area
            };
            console.log(`[createOrUpdateReport] Updated existing author: ${newAuthor.name || newAuthor.email}`);
          } else {
            // New author - add to list
            mergedShortlistedAuthors.push(newAuthor);
            console.log(`[createOrUpdateReport] Added new author: ${newAuthor.name || newAuthor.email}`);
          }
        });
      }

      console.log(`[createOrUpdateReport] Final merged authors count: ${mergedShortlistedAuthors.length}`);
      console.log(`[createOrUpdateReport] Sample merged author:`, mergedShortlistedAuthors[0] ? {
        name: mergedShortlistedAuthors[0].name,
        keywords: mergedShortlistedAuthors[0].keywords?.substring(0, 50) + '...',
        subject_area: mergedShortlistedAuthors[0].subject_area
      } : 'No authors');

      // Preserve existing keywords if no new keywords provided
      const finalKeywords = input.keywords || existing.keywords || null;

      // Preserve recommendationsCount if it's higher (to avoid losing historical data)
      // This ensures we don't reduce the count when updating with partial data
      const finalRecommendationsCount = Math.max(
        input.recommendationsCount || 0,
        existing.recommendationsCount || 0
      );

      console.log(`[createOrUpdateReport] Counts - Recommendations: ${finalRecommendationsCount} (existing: ${existing.recommendationsCount}, new: ${input.recommendationsCount}), Shortlisted: ${mergedShortlistedAuthors.length}`);

      // Update existing report
      const updated = await this.prisma.userReport.update({
        where: { id: existing.id },
        data: {
          processTitle: input.processTitle,
          recommendationsCount: finalRecommendationsCount, // Use max to preserve historical data
          shortlistedCount: mergedShortlistedAuthors.length, // Use merged count
          reviewersCount: input.reviewersCount,
          shortlistedAuthors: mergedShortlistedAuthors.length > 0 ? JSON.stringify(mergedShortlistedAuthors) : null,
          recommendedAuthors: input.recommendedAuthors ? JSON.stringify(input.recommendedAuthors) : null,
          keywords: finalKeywords,
          reportDate,
        },
      });

      return this.mapToUserReportData(updated);
    } else {
      // Create new report
      const created = await this.prisma.userReport.create({
        data: {
          userId: input.userId,
          processId: input.processId,
          processTitle: input.processTitle,
          recommendationsCount: input.recommendationsCount,
          shortlistedCount: input.shortlistedCount,
          reviewersCount: input.reviewersCount,
          shortlistedAuthors: input.shortlistedAuthors ? JSON.stringify(input.shortlistedAuthors) : null,
          recommendedAuthors: input.recommendedAuthors ? JSON.stringify(input.recommendedAuthors) : null,
          keywords: input.keywords || null,
          reportDate,
        },
      });

      return this.mapToUserReportData(created);
    }
  }

  /**
   * Get reports for a specific user with optional filters
   * If userId is empty string, returns all reports (for admin)
   */
  async getUserReports(
    userId: string,
    filters: UserReportFilters = {}
  ): Promise<UserReportSummary> {
    const where: any = {};

    // Only filter by userId if provided (non-empty)
    if (userId && userId.trim() !== '') {
      where.userId = userId;
    }

    if (filters.processId) {
      where.processId = filters.processId;
    }

    if (filters.dateFrom || filters.dateTo) {
      where.reportDate = {};
      if (filters.dateFrom) {
        where.reportDate.gte = filters.dateFrom;
      }
      if (filters.dateTo) {
        where.reportDate.lte = filters.dateTo;
      }
    }

    const reports = await this.prisma.userReport.findMany({
      where,
      orderBy: { reportDate: 'desc' },
    });

    const mappedReports = reports.map(r => this.mapToUserReportData(r));

    // Calculate summary statistics
    const totalProcesses = mappedReports.length;
    const totalReviewers = mappedReports.reduce((sum, r) => sum + r.reviewersCount, 0);
    const totalShortlisted = mappedReports.reduce((sum, r) => sum + r.shortlistedCount, 0);

    return {
      totalProcesses,
      totalReviewers,
      totalShortlisted,
      averageReviewers: totalProcesses > 0 ? totalReviewers / totalProcesses : 0,
      averageShortlisted: totalProcesses > 0 ? totalShortlisted / totalProcesses : 0,
      reports: mappedReports,
    };
  }

  /**
   * Get all reports (admin only) with optional filters
   */
  async getAllReports(filters: UserReportFilters = {}): Promise<UserReportData[]> {
    const where: any = {};

    if (filters.userId) {
      where.userId = filters.userId;
    }

    if (filters.processId) {
      where.processId = filters.processId;
    }

    if (filters.dateFrom || filters.dateTo) {
      where.reportDate = {};
      if (filters.dateFrom) {
        where.reportDate.gte = filters.dateFrom;
      }
      if (filters.dateTo) {
        where.reportDate.lte = filters.dateTo;
      }
    }

    const reports = await this.prisma.userReport.findMany({
      where,
      orderBy: { reportDate: 'desc' },
    });

    return reports.map(r => this.mapToUserReportData(r));
  }

  /**
   * Generate report for a specific process
   * This calculates the counts from actual data
   */
  async generateReportForProcess(processId: string): Promise<UserReportData | null> {
    // Get process details including metadata
    const process = await this.prisma.process.findUnique({
      where: { id: processId },
      include: {
        processAuthors: {
          include: {
            author: {
              include: {
                affiliations: {
                  include: {
                    affiliation: true,
                  },
                },
              },
            },
          },
        },
        shortlists: true,
      },
    });

    if (!process) {
      return null;
    }

    // Count candidates (authors that appeared in Recommendations step)
    const candidateCount = process.processAuthors.filter(
      pa => pa.role === 'CANDIDATE'
    ).length;

    // Count shortlisted authors (final selection)
    const shortlistedCount = process.processAuthors.filter(
      pa => pa.role === 'SHORTLISTED'
    ).length;

    // Check if report already exists to preserve the original reviewers count
    const existingReport = await this.prisma.userReport.findFirst({
      where: { processId },
    });

    // Recommended Reviewers count = only CANDIDATE role authors
    // IMPORTANT: Once set, we don't recalculate to preserve historical accuracy
    // Use existing count if available, otherwise use current candidate count
    const reviewersCount = existingReport?.reviewersCount || candidateCount;

    // For backwards compatibility
    const recommendationsCount = reviewersCount;

    // Parse metadata to get author affiliations
    let authorsMetadata: any[] = [];
    try {
      if (process.metadata) {
        const metadata = typeof process.metadata === 'string' 
          ? JSON.parse(process.metadata) 
          : process.metadata;
        authorsMetadata = metadata?.authors || [];
      }
    } catch (error) {
      console.error(`[generateReportForProcess] Error parsing metadata:`, error);
    }

    // Get shortlisted author details
    const shortlistedAuthorsData = process.processAuthors
      .filter(pa => pa.role === 'SHORTLISTED')
      .map(pa => {
        // Try to get affiliation from metadata first, then from author field
        const authorMeta = authorsMetadata.find(
          a => a.email === pa.author.email || a.name === pa.author.name
        );
        
        const affiliation = pa.author.affiliation ||
                           authorMeta?.affiliations?.[0]?.institutionName ||
                           pa.author.affiliations?.[0]?.affiliation?.institutionName;
        
        return {
          name: pa.author.name,
          email: pa.author.email || undefined,
          affiliation: affiliation || undefined,
          keywords: undefined, // Will be populated by Python API call
          subject_area: undefined, // Will be populated by Python API call
        };
      });

    // Fetch keywords and subject_area from Python API
    let processKeywords: string | undefined;
    if (shortlistedAuthorsData.length > 0) {
      try {
        const jobId = process.metadata && typeof process.metadata === 'object' && 'job_id' in process.metadata
          ? (process.metadata as any).job_id
          : undefined;

        if (jobId) {
          console.log(`[generateReportForProcess] Fetching keywords/subject_area for job_id: ${jobId}`);
          
          const formData = new URLSearchParams();
          shortlistedAuthorsData.forEach(author => {
            formData.append('selected_authors', author.name);
          });

          const response = await fetch(
            `${PYTHON_API_URL}/shortlisted_keywords_subject_area?job_id=${jobId}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: formData.toString(),
            }
          );

          if (response.ok) {
            const data: any = await response.json();
            console.log(`[generateReportForProcess] Received keywords/subject_area for ${data.reviewers?.length || 0} authors`);
            
            // Store keywords at process level
            if (data.reviewers && data.reviewers.length > 0) {
              processKeywords = data.reviewers[0].keywords;
              
              // Enrich shortlisted authors with subject_area and keywords
              shortlistedAuthorsData.forEach(author => {
                const matchingReviewer = data.reviewers.find(
                  (r: any) => r.author === author.name || r.email === author.email
                );
                if (matchingReviewer) {
                  author.keywords = matchingReviewer.keywords;
                  author.subject_area = matchingReviewer.subject_area;
                }
              });
            }
          } else {
            console.warn(`[generateReportForProcess] Python API call failed: ${response.statusText}`);
          }
        } else {
          console.warn('[generateReportForProcess] No job_id found in process metadata');
        }
      } catch (error) {
        console.error('[generateReportForProcess] Error fetching keywords/subject_area:', error);
        // Continue without keywords/subject_area
      }
    }

    // Get recommended author details (CANDIDATE role)
    const recommendedAuthorsData = process.processAuthors
      .filter(pa => pa.role === 'CANDIDATE')
      .map(pa => {
        // Try to get affiliation from metadata first, then from author field
        const authorMeta = authorsMetadata.find(
          a => a.email === pa.author.email || a.name === pa.author.name
        );
        
        const affiliation = pa.author.affiliation ||
                           authorMeta?.affiliations?.[0]?.institutionName ||
                           pa.author.affiliations?.[0]?.affiliation?.institutionName;
        
        return {
          name: pa.author.name,
          email: pa.author.email || undefined,
          affiliation: affiliation || undefined,
        };
      });

    console.log(`[generateReportForProcess] Process ${processId}:`);
    console.log(`  - CANDIDATE role (current): ${candidateCount}`);
    console.log(`  - SHORTLISTED role: ${shortlistedCount}`);
    console.log(`  - Total Reviewers (reported): ${reviewersCount}${existingReport?.reviewersCount ? ' (preserved from original)' : ' (new)'}`);
    console.log(`  - Shortlisted authors details: ${shortlistedAuthorsData.length} authors`);
    console.log(`  - Recommended authors details: ${recommendedAuthorsData.length} authors`);
    if (shortlistedAuthorsData.length > 0) {
      console.log(`  - Sample shortlisted author:`, JSON.stringify(shortlistedAuthorsData[0]));
    }
    if (recommendedAuthorsData.length > 0) {
      console.log(`  - Sample recommended author:`, JSON.stringify(recommendedAuthorsData[0]));
    }

    // Use actual data lengths for accurate counts
    // recommendationsCount should reflect the actual recommended authors (CANDIDATE role)
    const actualRecommendationsCount = recommendedAuthorsData.length;
    
    // For reviewersCount, preserve existing or use current count
    // This represents the total reviewers that were initially recommended
    const actualReviewersCount = existingReport?.reviewersCount || actualRecommendationsCount;

    // Create or update the report
    const report = await this.createOrUpdateReport({
      userId: process.userId,
      processId: process.id,
      processTitle: process.title,
      recommendationsCount: actualRecommendationsCount, // Use actual data length
      shortlistedCount, // This will be recalculated in createOrUpdateReport after merging
      reviewersCount: actualReviewersCount,
      shortlistedAuthors: shortlistedAuthorsData,
      recommendedAuthors: recommendedAuthorsData,
      keywords: processKeywords,
    });

    return report;
  }

  /**
   * Get report summary grouped by date
   */
  async getReportsByDateRange(
    userId: string,
    dateFrom: Date,
    dateTo: Date
  ): Promise<{ date: string; recommendationsCount: number; shortlistedCount: number }[]> {
    const reports = await this.prisma.userReport.findMany({
      where: {
        userId,
        reportDate: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      orderBy: { reportDate: 'asc' },
    });

    // Group by date
    const groupedByDate = new Map<string, { recommendationsCount: number; shortlistedCount: number }>();

    reports.forEach(report => {
      const dateStr = report.reportDate.toISOString().split('T')[0];
      const existing = groupedByDate.get(dateStr);

      if (existing) {
        existing.recommendationsCount += report.recommendationsCount;
        existing.shortlistedCount += report.shortlistedCount;
      } else {
        groupedByDate.set(dateStr, {
          recommendationsCount: report.recommendationsCount,
          shortlistedCount: report.shortlistedCount,
        });
      }
    });

    return Array.from(groupedByDate.entries()).map(([date, counts]) => ({
      date,
      ...counts,
    }));
  }

  /**
   * Delete report by ID
   */
  async deleteReport(reportId: string): Promise<boolean> {
    try {
      await this.prisma.userReport.delete({
        where: { id: reportId },
      });
      return true;
    } catch {
      return false;
    }
  }

  private mapToUserReportData(report: any): UserReportData {
    let shortlistedAuthors;
    let recommendedAuthors;
    
    try {
      if (report.shortlistedAuthors) {
        shortlistedAuthors = typeof report.shortlistedAuthors === 'string'
          ? JSON.parse(report.shortlistedAuthors)
          : report.shortlistedAuthors;
        console.log(`[mapToUserReportData] Parsed ${shortlistedAuthors?.length || 0} shortlisted authors for report ${report.id}`);
      }
    } catch (error) {
      console.error('Error parsing shortlistedAuthors:', error);
      shortlistedAuthors = undefined;
    }

    try {
      if (report.recommendedAuthors) {
        recommendedAuthors = typeof report.recommendedAuthors === 'string'
          ? JSON.parse(report.recommendedAuthors)
          : report.recommendedAuthors;
        console.log(`[mapToUserReportData] Parsed ${recommendedAuthors?.length || 0} recommended authors for report ${report.id}`);
      }
    } catch (error) {
      console.error('Error parsing recommendedAuthors:', error);
      recommendedAuthors = undefined;
    }

    return {
      id: report.id,
      userId: report.userId,
      processId: report.processId,
      processTitle: report.processTitle,
      recommendationsCount: report.recommendationsCount,
      shortlistedCount: report.shortlistedCount,
      reviewersCount: report.reviewersCount || 0,
      shortlistedAuthors,
      recommendedAuthors,
      keywords: report.keywords || undefined,
      reportDate: report.reportDate,
      createdAt: report.createdAt,
    };
  }
}
