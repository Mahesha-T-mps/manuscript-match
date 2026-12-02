import { Request, Response, NextFunction } from 'express';
import { AdminService } from '@/services/AdminService';
import { UserService } from '@/services/UserService';
import { InvitationService } from '@/services/InvitationService';
import { PermissionService } from '@/services/PermissionService';
import { EmailService } from '@/services/EmailService';
import { ProcessRepository } from '@/repositories/ProcessRepository';
import { ActivityLogRepository } from '@/repositories/ActivityLogRepository';
import { UserRepository } from '@/repositories/UserRepository';
import { UserInvitationRepository } from '@/repositories/UserInvitationRepository';
import { PermissionRepository } from '@/repositories/PermissionRepository';
import { prisma } from '@/config/database';
import { ApiResponse, PaginatedResponse, UserRole, UserStatus, Permission } from '@/types';
import { CustomError, ErrorType } from '@/middleware/errorHandler';
import {
  validatePaginationParams,
  validateDateRange,
  inviteUserSchema,
  adminUpdateUserSchema,
  blockUserSchema,
  assignPermissionsSchema,
  updateRolePermissionsSchema,

  adminActivityLogFiltersSchema,
  activityLogExportSchema
} from '@/validation/schemas';
import { AdminExportFilters } from '@/services/AdminService';
import { AdminLogFilters } from '@/services/AdminService';



export class AdminController {
  private adminService: AdminService;
  private userService: UserService;
  private invitationService: InvitationService;
  private userRepository: UserRepository;
  private permissionService: PermissionService;

  constructor() {
    const processRepository = new ProcessRepository(prisma);
    const activityLogRepository = new ActivityLogRepository(prisma);
    const userRepository = new UserRepository(prisma);
    const userInvitationRepository = new UserInvitationRepository(prisma);
    const permissionRepository = new PermissionRepository(prisma);

    // Store repository as class property
    this.userRepository = userRepository;

    // Initialize services with their dependencies
    this.permissionService = new PermissionService(
      permissionRepository,
      userRepository,
      activityLogRepository
    );
    const emailService = new EmailService();

    this.adminService = new AdminService(
      processRepository,
      activityLogRepository,
      userRepository
    );

    this.userService = new UserService();

    this.invitationService = new InvitationService({
      userInvitationRepository,
      userRepository,
      activityLogRepository,
      emailService
    });
  }



  /**
   * Get comprehensive user activity logs for administrators
   * GET /api/admin/logs
   */
  getAllLogs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Validate pagination parameters
      const { page = 1, limit = 50 } = validatePaginationParams(req.query);

      // Extract filter parameters
      const {
        userId,
        processId,
        action,
        startDate,
        endDate,
        search,
        sortBy = 'timestamp',
        sortOrder = 'desc'
      } = req.query;

      // Validate date range if provided
      if (startDate || endDate) {
        validateDateRange({ startDate: startDate as string, endDate: endDate as string });
      }

      const filters: AdminLogFilters = {
        userId: userId as string,
        processId: processId as string,
        action: action as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        search: search as string,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc'
      };

      const result = await this.adminService.getAllLogs(
        page,
        limit,
        filters
      );

      const response: PaginatedResponse<any> = {
        success: true,
        data: result.logs,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get admin dashboard statistics
   * GET /api/admin/stats
   */
  getAdminStats = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const stats = await this.adminService.getAdminStats();

      const response: ApiResponse<any> = {
        success: true,
        data: stats
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all processes across all users
   * GET /api/admin/processes
   */
  getAllProcesses = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Validate pagination parameters
      const { page = 1, limit = 50 } = validatePaginationParams(req.query);

      // Extract filter parameters
      const {
        userId,
        status,
        sortBy = 'updatedAt',
        sortOrder = 'desc',
        dateFrom,
        dateTo,
        search
      } = req.query;

      // Validate date range if provided
      if (dateFrom || dateTo) {
        validateDateRange(dateFrom as string, dateTo as string);
      }

      // Build filters
      const filters: any = {};
      if (userId) filters.userId = userId as string;
      if (status) filters.status = status as string;
      if (sortBy) filters.sortBy = sortBy as string;
      if (sortOrder) filters.sortOrder = sortOrder as 'asc' | 'desc';
      if (dateFrom) filters.dateFrom = new Date(dateFrom as string);
      if (dateTo) filters.dateTo = new Date(dateTo as string);
      if (search) filters.search = search as string;

      const result = await this.adminService.getAllProcesses(page, limit, filters);

      const response: PaginatedResponse<any> = {
        success: true,
        data: result.processes,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all users
   * GET /api/admin/users
   */
  getAllUsers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Validate pagination parameters
      const { page = 1, limit = 50 } = validatePaginationParams(req.query);

      // Extract filter parameters
      const {
        role,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        dateFrom,
        dateTo
      } = req.query;

      // Validate date range if provided
      if (dateFrom || dateTo) {
        validateDateRange(dateFrom as string, dateTo as string);
      }

      // Build filters
      const filters: any = {};
      if (role) filters.role = role as string;
      if (search) filters.search = search as string;
      if (sortBy) filters.sortBy = sortBy as string;
      if (sortOrder) filters.sortOrder = sortOrder as 'asc' | 'desc';
      if (dateFrom) filters.dateFrom = new Date(dateFrom as string);
      if (dateTo) filters.dateTo = new Date(dateTo as string);

      const result = await this.adminService.getAllUsers(page, limit, filters);

      const response: PaginatedResponse<any> = {
        success: true,
        data: result.users,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get detailed user information with processes and activity
   * GET /api/admin/users/:userId
   */
  getUserDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userId } = req.params;

      if (!userId) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      const userDetails = await this.adminService.getUserDetails(userId);

      if (!userDetails) {
        throw new CustomError(
          ErrorType.NOT_FOUND,
          'User not found',
          404
        );
      }

      const response: ApiResponse<any> = {
        success: true,
        data: userDetails
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };



  /**
   * Export admin data in various formats
   * GET /api/admin/export/:type
   */
  exportAdminData = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { type } = req.params;
      const { format = 'csv', startDate, endDate } = req.query;

      if (!type || !['processes', 'logs', 'users'].includes(type)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Invalid export type. Must be one of: processes, logs, users',
          400
        );
      }

      if (!['csv', 'xlsx'].includes(format as string)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Invalid export format. Must be csv or xlsx',
          400
        );
      }

      const filters: AdminExportFilters = {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      };

      const exportResult = await this.adminService.exportData(
        type as 'processes' | 'logs' | 'users',
        format as 'csv' | 'xlsx',
        filters
      );

      // Set appropriate headers for file download
      res.setHeader('Content-Type', exportResult.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportResult.filename}"`);
      res.send(exportResult.data);
    } catch (error) {
      next(error);
    }
  };

  // User Management Methods

  /**
   * Invite a new user to the system
   * POST /api/admin/users/invite
   */
  inviteUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { error, value } = inviteUserSchema.validate(req.body);
      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      const { email, role } = value;
      const invitedBy = req.user!.id;

      const invitation = await this.invitationService.inviteUser({ email, role, invitedBy });

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status,
          invitedAt: invitation.invitedAt,
          expiresAt: invitation.expiresAt
        }
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Promote a user to admin status
   * PUT /api/admin/users/:id/promote
   */
  promoteUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const promotedBy = req.user!.id;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      if (id === promotedBy) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Cannot promote yourself',
          400
        );
      }

      const user = await this.userService.promoteToAdmin(id, promotedBy);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          role: user.role,
          status: user.status,
          updatedAt: user.updatedAt
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete a user from the system
   * DELETE /api/admin/users/:id
   */
  deleteUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const deletedBy = req.user!.id;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      if (id === deletedBy) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Cannot delete yourself',
          400
        );
      }

      await this.userService.deleteUser(id, deletedBy);

      const response: ApiResponse<any> = {
        success: true,
        data: { message: 'User deleted successfully' }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update user information
   * PUT /api/admin/users/:id
   */
  updateUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { error, value } = adminUpdateUserSchema.validate(req.body);

      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      const user = await this.userService.updateUser(id, value, req.user!.id);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          role: user.role,
          status: user.status,
          updatedAt: user.updatedAt
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update user customer type
   * PUT /api/admin/users/:id/customer-type
   */
  updateUserCustomerType = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { customerType } = req.body;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      if (!customerType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(customerType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Valid customer type is required (SPRINGER, WILEY, F1000, DMP, AJE RQE)',
          400
        );
      }

      // Update user customer type in database
      const user = await this.userRepository.update(id, {
        userType: customerType,
        updatedAt: new Date()
      });

      if (!user) {
        throw new CustomError(
          ErrorType.NOT_FOUND,
          'User not found',
          404
        );
      }

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          userType: user.userType,
          updatedAt: user.updatedAt
        },
        message: `Customer type updated to ${customerType}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update user MSXpert access
   * PUT /api/admin/users/:id/msxpert-access
   */
  updateUserMSXpertAccess = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { msxpertAccess } = req.body;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      if (typeof msxpertAccess !== 'boolean') {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'MSXpert access must be a boolean value',
          400
        );
      }

      // Update user MSXpert access in database
      const user = await this.userRepository.update(id, {
        msxpertAccess: msxpertAccess,
        updatedAt: new Date()
      });

      if (!user) {
        throw new CustomError(
          ErrorType.NOT_FOUND,
          'User not found',
          404
        );
      }

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          msxpertAccess: user.msxpertAccess,
          updatedAt: user.updatedAt
        },
        message: `MSXpert access ${msxpertAccess ? 'granted' : 'revoked'}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update user CompareXpert access
   * PUT /api/admin/users/:id/comparexpert-access
   */
  updateUserCompareXpertAccess = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { comparexpertAccess } = req.body;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      if (typeof comparexpertAccess !== 'boolean') {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'CompareXpert access must be a boolean value',
          400
        );
      }

      // Update user CompareXpert access in database
      const user = await this.userRepository.update(id, {
        comparexpertAccess: comparexpertAccess,
        updatedAt: new Date()
      });

      if (!user) {
        throw new CustomError(
          ErrorType.NOT_FOUND,
          'User not found',
          404
        );
      }

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          comparexpertAccess: user.comparexpertAccess,
          updatedAt: user.updatedAt
        },
        message: `CompareXpert access ${comparexpertAccess ? 'granted' : 'revoked'}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Block a user temporarily
   * PUT /api/admin/users/:id/block
   */
  blockUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { error, value } = blockUserSchema.validate(req.body);

      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      const blockedBy = req.user!.id;
      const { reason } = value;

      if (id === blockedBy) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Cannot block yourself',
          400
        );
      }

      const user = await this.userService.blockUser(id, blockedBy, reason);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          status: user.status,
          blockedAt: user.blockedAt,
          blockedBy: user.blockedBy
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Unblock a previously blocked user
   * PUT /api/admin/users/:id/unblock
   */
  unblockUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const unblockedBy = req.user!.id;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      const user = await this.userService.unblockUser(id, unblockedBy);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          id: user.id,
          email: user.email,
          status: user.status,
          blockedAt: user.blockedAt,
          blockedBy: user.blockedBy
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  // Permission Management Methods

  /**
   * Assign custom permissions to a user
   * PUT /api/admin/users/:id/permissions
   */
  assignUserPermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;
      const { error, value } = assignPermissionsSchema.validate(req.body);

      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      const { permissions } = value;
      const assignedBy = req.user!.id;

      // Validate that all permission IDs exist and convert to names
      const permissionNames: string[] = [];
      for (const permissionId of permissions) {
        const permission = await this.permissionService.getAllPermissions();
        const foundPermission = permission.find(p => p.id === permissionId);
        if (!foundPermission) {
          throw new CustomError(
            ErrorType.NOT_FOUND,
            `Permission not found: ${permissionId}`,
            404
          );
        }
        permissionNames.push(foundPermission.name);
      }

      // Get current user permissions to determine what to add/remove
      const currentPermissions = await this.permissionService.getUserEffectivePermissions(id);
      const currentCustomPermissionNames = currentPermissions.customPermissions.map(p => p.name);

      // Determine permissions to add and remove
      const permissionsToAdd = permissionNames.filter(name => !currentCustomPermissionNames.includes(name));
      const permissionsToRemove = currentCustomPermissionNames.filter(name => !permissionNames.includes(name));

      // Add new permissions
      for (const permissionName of permissionsToAdd) {
        await this.permissionService.grantUserPermission(id, permissionName, assignedBy);
      }

      // Remove permissions that are no longer assigned
      for (const permissionName of permissionsToRemove) {
        await this.permissionService.revokeUserPermission(id, permissionName, assignedBy);
      }

      // Get updated permissions
      const updatedPermissions = await this.permissionService.getUserEffectivePermissions(id);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          userId: id,
          customPermissions: updatedPermissions.customPermissions,
          allPermissions: updatedPermissions.allPermissions
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update permissions for a role
   * PUT /api/admin/roles/:role/permissions
   */
  updateRolePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { role } = req.params;
      const { error, value } = updateRolePermissionsSchema.validate(req.body);

      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      if (!role || !Object.values(UserRole).includes(role as UserRole)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Invalid role specified',
          400
        );
      }

      const { permissions } = value;
      const updatedBy = req.user!.id;

      // Validate that all permission IDs exist and convert to names
      const permissionNames: string[] = [];
      const allPermissions = await this.permissionService.getAllPermissions();

      for (const permissionId of permissions) {
        const foundPermission = allPermissions.find(p => p.id === permissionId);
        if (!foundPermission) {
          throw new CustomError(
            ErrorType.NOT_FOUND,
            `Permission not found: ${permissionId}`,
            404
          );
        }
        permissionNames.push(foundPermission.name);
      }

      // Update role permissions
      await this.permissionService.updateRolePermissions(
        role as UserRole,
        permissionNames,
        updatedBy
      );

      // Get updated role permissions
      const updatedRolePermissions = await this.permissionService.getRolePermissions(role as UserRole);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          role,
          permissions: updatedRolePermissions
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all available permissions
   * GET /api/admin/permissions
   */
  getAllPermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const permissions = await this.permissionService.getAllPermissions();

      // Group permissions by resource for better organization
      const groupedPermissions = permissions.reduce((acc, permission) => {
        if (!acc[permission.resource]) {
          acc[permission.resource] = [];
        }
        acc[permission.resource]?.push(permission);
        return acc;
      }, {} as Record<string, Permission[]>);

      const response: ApiResponse<any> = {
        success: true,
        data: {
          permissions,
          groupedPermissions,
          total: permissions.length
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };



  // Audit Management Methods

  /**
   * Verify audit trail integrity
   */
  verifyAuditTrail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { AuditVerificationUtils } = await import('@/utils/auditVerification');
      const auditUtils = new AuditVerificationUtils();

      const result = await auditUtils.verifyFullAuditTrail();

      const response: ApiResponse<any> = {
        success: result.isValid,
        message: result.summary,
        data: result.details
      };

      res.status(result.isValid ? 200 : 422).json(response);
      await auditUtils.close();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get audit trail statistics
   */
  getAuditStatistics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { AuditVerificationUtils } = await import('@/utils/auditVerification');
      const auditUtils = new AuditVerificationUtils();

      const result = await auditUtils.getAuditStatistics();

      const response: ApiResponse<any> = {
        success: true,
        message: result.summary,
        data: result.details
      };

      res.json(response);
      await auditUtils.close();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Manually trigger audit log rotation
   */
  rotateAuditLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { AuditVerificationUtils } = await import('@/utils/auditVerification');
      const auditUtils = new AuditVerificationUtils();

      const result = await auditUtils.performLogRotation();

      const response: ApiResponse<any> = {
        success: result.success,
        message: result.summary,
        data: result.details
      };

      res.status(result.success ? 200 : 500).json(response);
      await auditUtils.close();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Clean up old audit archive files
   */
  cleanupAuditArchives = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { AuditVerificationUtils } = await import('@/utils/auditVerification');
      const auditUtils = new AuditVerificationUtils();

      const result = await auditUtils.cleanupOldArchives();

      const response: ApiResponse<any> = {
        success: result.success,
        message: result.summary,
        data: result.details
      };

      res.status(result.success ? 200 : 500).json(response);
      await auditUtils.close();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Run comprehensive audit health check
   */
  auditHealthCheck = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { AuditVerificationUtils } = await import('@/utils/auditVerification');
      const auditUtils = new AuditVerificationUtils();

      const result = await auditUtils.runHealthCheck();

      const response: ApiResponse<any> = {
        success: result.overallHealth !== 'critical',
        message: result.summary,
        data: {
          overallHealth: result.overallHealth,
          checks: result.checks
        }
      };

      const statusCode = result.overallHealth === 'critical' ? 500 :
        result.overallHealth === 'warning' ? 422 : 200;

      res.status(statusCode).json(response);
      await auditUtils.close();
    } catch (error) {
      next(error);
    }
  };

  // Activity Log Management Methods

  /**
   * Get activity logs with advanced filtering and pagination
   * GET /api/admin/activity-logs
   */
  getActivityLogs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { page = 1, limit = 50 } = validatePaginationParams(req.query);

      const {
        userId,
        processId,
        action,
        resourceType,
        resourceId,
        ipAddress,
        startDate,
        endDate,
        search,
        sortBy = 'timestamp',
        sortOrder = 'desc'
      } = req.query;

      // Validate date range if provided
      if (startDate || endDate) {
        validateDateRange({ startDate: startDate as string, endDate: endDate as string });
      }

      const filters: AdminLogFilters = {
        userId: userId as string,
        processId: processId as string,
        action: action as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        search: search as string,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc'
      };

      const result = await this.adminService.getAllLogs(page, limit, filters);

      const response: PaginatedResponse<any> = {
        success: true,
        data: result.logs,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };





  /**
   * Export activity logs in various formats
   * GET /api/admin/activity-logs/export
   */
  exportActivityLogs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { error, value } = activityLogExportSchema.validate(req.query);
      if (error) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          error.details?.[0]?.message || 'Validation error',
          400
        );
      }

      const {
        format,
        userId,
        processId,
        action,
        resourceType,
        resourceId,
        startDate,
        endDate,
        search
      } = value;

      // Helper function to remove undefined properties
      const removeUndefined = <T extends Record<string, any>>(obj: T): Partial<T> => {
        return Object.fromEntries(
          Object.entries(obj).filter(([_, value]) => value !== undefined)
        ) as Partial<T>;
      };

      const filters = removeUndefined({
        userId,
        processId,
        action,
        resourceType,
        resourceId,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        search
      });

      const exportResult = await this.adminService.exportActivityLogs(filters, format);

      // Set appropriate headers for file download
      res.setHeader('Content-Type', exportResult.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportResult.filename}"`);
      res.send(exportResult.data);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get user-specific activity logs
   * GET /api/admin/users/:id/activity
   */
  getUserActivityLogs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'User ID is required',
          400
        );
      }

      // Validate pagination and filter parameters
      const { page = 1, limit = 20 } = validatePaginationParams(req.query);

      const {
        processId,
        action,
        resourceType,
        startDate,
        endDate,
        search,
        sortBy = 'timestamp',
        sortOrder = 'desc'
      } = req.query;

      // Validate date range if provided
      if (startDate || endDate) {
        validateDateRange({ startDate: startDate as string, endDate: endDate as string });
      }

      const filters: AdminLogFilters = {
        userId: id,
        processId: processId as string,
        action: action as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        search: search as string,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc'
      };

      const result = await this.adminService.getAllLogs(page, limit, filters);

      const response: PaginatedResponse<any> = {
        success: true,
        data: result.logs,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get system health status
   * GET /api/admin/health
   */
  getSystemHealth = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Mock system health data
      const systemHealth = {
        status: 'healthy' as const,
        services: {
          database: 'up' as const,
          externalApis: 'degraded' as const,
          fileStorage: 'up' as const
        },
        uptime: Math.floor(process.uptime()),
        version: '1.0.0'
      };

      const response: ApiResponse<typeof systemHealth> = {
        success: true,
        data: systemHealth,
        message: 'System health retrieved successfully'
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get system alerts
   * GET /api/admin/alerts
   */
  getSystemAlerts = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { severity, limit = 10, resolved } = req.query;

      // Mock system alerts data
      let mockAlerts = [
        {
          id: '1',
          severity: 'medium' as const,
          message: 'External API response time increased by 15%',
          details: { service: 'PubMed API', responseTime: '2.3s' },
          timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
          resolved: false
        },
        {
          id: '2',
          severity: 'low' as const,
          message: 'Scheduled maintenance completed successfully',
          details: { duration: '45 minutes', affectedServices: ['database'] },
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          resolved: true,
          resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 1.5).toISOString()
        },
        {
          id: '3',
          severity: 'high' as const,
          message: 'High memory usage detected on server',
          details: { usage: '87%', threshold: '85%' },
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
          resolved: true,
          resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString()
        }
      ];

      // Apply filters
      if (severity) {
        mockAlerts = mockAlerts.filter(alert => alert.severity === severity);
      }

      if (resolved !== undefined) {
        const isResolved = resolved === 'true';
        mockAlerts = mockAlerts.filter(alert => alert.resolved === isResolved);
      }

      if (limit) {
        mockAlerts = mockAlerts.slice(0, parseInt(limit as string));
      }

      const response: ApiResponse<typeof mockAlerts> = {
        success: true,
        data: mockAlerts,
        message: 'System alerts retrieved successfully'
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  // Database Permission Management Methods

  /**
   * Get all database permissions
   * GET /api/admin/database-permissions
   */
  getDatabasePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const permissions = await prisma.databasePermission.findMany({
        orderBy: [{ userType: 'asc' }, { database: 'asc' }]
      });

      const response: ApiResponse<any> = {
        success: true,
        data: permissions
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get database permissions for a specific user type
   * GET /api/admin/database-permissions/:userType
   */
  getUserTypeDatabasePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType } = req.params;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Valid user type is required',
          400
        );
      }

      const permissions = await prisma.databasePermission.findMany({
        where: { userType }
      });

      const response: ApiResponse<any> = {
        success: true,
        data: permissions
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update database permission for a user type
   * PUT /api/admin/database-permissions
   */
  updateDatabasePermission = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType, database, hasAccess } = req.body;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Valid user type is required',
          400
        );
      }

      if (!database || !['PubMed', 'AJE', 'WileyLibrary', 'ScienceDirect', 'TandFonline'].includes(database)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Valid database is required',
          400
        );
      }

      if (typeof hasAccess !== 'boolean') {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'hasAccess must be a boolean value',
          400
        );
      }

      // Upsert the permission
      const permission = await prisma.databasePermission.upsert({
        where: {
          userType_database: {
            userType,
            database
          }
        },
        update: {
          hasAccess,
          updatedAt: new Date()
        },
        create: {
          userType,
          database,
          hasAccess
        }
      });

      const response: ApiResponse<any> = {
        success: true,
        data: permission,
        message: `Database access ${hasAccess ? 'granted' : 'revoked'} for ${userType} to ${database}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Bulk update database permissions for a user type
   * POST /api/admin/database-permissions/bulk
   */
  bulkUpdateDatabasePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType, permissions } = req.body;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Valid user type is required',
          400
        );
      }

      if (!Array.isArray(permissions)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Permissions must be an array',
          400
        );
      }

      // Update all permissions for this user type
      const updatedPermissions = [];
      for (const perm of permissions) {
        const { database, hasAccess } = perm;

        if (!database || !['PubMed', 'AJE', 'WileyLibrary', 'ScienceDirect', 'TandFonline'].includes(database)) {
          continue;
        }

        const permission = await prisma.databasePermission.upsert({
          where: {
            userType_database: {
              userType,
              database
            }
          },
          update: {
            hasAccess,
            updatedAt: new Date()
          },
          create: {
            userType,
            database,
            hasAccess
          }
        });

        updatedPermissions.push(permission);
      }

      const response: ApiResponse<any> = {
        success: true,
        data: updatedPermissions,
        message: `Updated ${updatedPermissions.length} database permissions for ${userType}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Initialize default database permissions
   * POST /api/admin/database-permissions/initialize
   */
  initializeDatabasePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userTypes = ['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'];
      const databases = ['PubMed', 'TandFonline', 'ScienceDirect', 'WileyLibrary', 'AJE'];

      const defaultPermissions = [];

      for (const userType of userTypes) {
        for (const database of databases) {
          // AJE database only accessible to AJE RQE by default
          const hasAccess = database === 'AJE' ? userType === 'AJE RQE' : true;

          const permission = await prisma.databasePermission.upsert({
            where: {
              userType_database: {
                userType,
                database
              }
            },
            update: {},
            create: {
              userType,
              database,
              hasAccess
            }
          });

          defaultPermissions.push(permission);
        }
      }

      const response: ApiResponse<any> = {
        success: true,
        data: defaultPermissions,
        message: `Initialized ${defaultPermissions.length} database permissions`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all validation conditions for all user types
   * GET /api/admin/validation-conditions
   */
  getAllValidationConditions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const conditions = await prisma.userTypeValidationCondition.findMany({
        orderBy: [{ userType: 'asc' }, { conditionId: 'asc' }]
      });

      const response: ApiResponse<any> = {
        success: true,
        data: conditions
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get validation conditions for a specific user type
   * GET /api/admin/validation-conditions/:userType
   */
  getUserTypeValidationConditions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType } = req.params;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          `Invalid user type: ${userType}`
        );
      }

      const conditions = await prisma.userTypeValidationCondition.findMany({
        where: { userType }
      });

      const response: ApiResponse<any> = {
        success: true,
        data: conditions
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update validation condition for a user type
   * PUT /api/admin/validation-conditions
   */
  updateValidationCondition = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType, conditionId, isEnabled } = req.body;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          `Invalid user type: ${userType}`
        );
      }

      if (!conditionId) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Condition ID is required'
        );
      }

      if (typeof isEnabled !== 'boolean') {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'isEnabled must be a boolean value'
        );
      }

      const condition = await prisma.userTypeValidationCondition.update({
        where: {
          userType_conditionId: {
            userType,
            conditionId
          }
        },
        data: {
          isEnabled,
          updatedAt: new Date()
        }
      });

      const response: ApiResponse<any> = {
        success: true,
        data: condition,
        message: `Validation condition ${isEnabled ? 'enabled' : 'disabled'} for ${userType}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Batch update validation conditions for a user type
   * POST /api/admin/validation-conditions/batch
   */
  batchUpdateValidationConditions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { userType, conditions } = req.body;

      if (!userType || !['SPRINGER', 'WILEY', 'F1000', 'DMP', 'AJE RQE', 'T&F'].includes(userType)) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          `Invalid user type: ${userType}`
        );
      }

      if (!Array.isArray(conditions) || conditions.length === 0) {
        throw new CustomError(
          ErrorType.VALIDATION_ERROR,
          'Conditions array is required'
        );
      }

      const updatedConditions = [];

      for (const { conditionId, isEnabled } of conditions) {
        const condition = await prisma.userTypeValidationCondition.update({
          where: {
            userType_conditionId: {
              userType,
              conditionId
            }
          },
          data: {
            isEnabled,
            updatedAt: new Date()
          }
        });
        updatedConditions.push(condition);
      }

      const response: ApiResponse<any> = {
        success: true,
        data: updatedConditions,
        message: `Updated ${updatedConditions.length} validation conditions for ${userType}`
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };
}