import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets, SelectQueryBuilder } from 'typeorm';
import { Application } from '../../entities/application.entity';
import { InvoiceV2 } from '../../entities/invoiceV2.entity';
import { AppStatus } from '../../entities/appStatus.entity';
import { ApplicationSubmission } from '../../entities/applicationSubmission.entity';
import { ApplicationSearchResult } from '../../dto/response/applicationSearchResponse';
import { LoggerService } from '../../logger/logger.service';
import { Filter } from '../../utilities/enums/application/filter.enum';
import { SortByDirection } from '../../utilities/enums/application/sortByDirection.enum';
import { SortByField } from '../../utilities/enums/application/sortByField.enum';
import { isMoreInformationStatus } from '../../utilities/applicationStatusComment';
import { StaffRoles } from '../assignment/staffRoles.enum';

@Injectable()
export class ApplicationSearchService {
  constructor(
    @InjectRepository(Application)
    private readonly applicationRepository: Repository<Application>,
    private readonly loggerService: LoggerService,
  ) {}

  private readonly serviceTypeMap = {
    relatingtositeID:
      'Relating to site identification, site disclosure statements or site releases',
    ReportReviews: 'Report reviews',
    ApprovedProfessionalStatements: 'Approved professional statements',
    CertificationDocuments: 'Certification Documents',
    Protocols: 'Protocols',
    EnvironmentalManagementArea: 'Environmental management area',
    OtherServicesAndFunctions: 'Other services and functions',
  };

  /**
   * Proponent recalled/resubmitted while staff requested more information.
   * Clears automatically when status leaves PEND (new current status row).
   */
  private isResubmittedAfterMoreInfoRequest(
    currentStatus: AppStatus | undefined,
    submissions: ApplicationSubmission[] | undefined,
  ): boolean {
    if (!isMoreInformationStatus(currentStatus?.statusType?.abbrev)) {
      return false;
    }

    const statusSetAt = currentStatus?.createdDateTime;
    if (!statusSetAt) {
      return false;
    }

    const latestSubmission = (submissions ?? [])
      .slice()
      .sort(
        (a, b) =>
          new Date(b.updatedDateTime).getTime() -
          new Date(a.updatedDateTime).getTime(),
      )[0];

    if (!latestSubmission?.updatedDateTime) {
      return false;
    }

    return (
      new Date(latestSubmission.updatedDateTime).getTime() >
      new Date(statusSetAt).getTime()
    );
  }

  private extractStringValue(data: any, useMapping: boolean = false): string {
    if (!data) return '';
    if (typeof data === 'string') {
      return useMapping && this.serviceTypeMap[data]
        ? this.serviceTypeMap[data]
        : data;
    }
    if (Array.isArray(data)) {
      return data
        .map((item) => {
          if (typeof item === 'string') {
            return useMapping && this.serviceTypeMap[item]
              ? this.serviceTypeMap[item]
              : item;
          }
          if (typeof item === 'object') {
            const value = item.label || item.value || item.key || '';
            return useMapping && this.serviceTypeMap[value]
              ? this.serviceTypeMap[value]
              : value;
          }
          return String(item);
        })
        .filter(Boolean)
        .join(', ');
    }
    if (typeof data === 'object') {
      const value = data.label || data.value || data.key || '';
      return useMapping && this.serviceTypeMap[value]
        ? this.serviceTypeMap[value]
        : value;
    }
    return String(data);
  }

  private applyDateRange(
    query: SelectQueryBuilder<Application>,
    column: string,
    columnKind: 'date' | 'timestamp',
    paramPrefix: string,
    from?: Date,
    to?: Date,
  ): void {
    const bound = (instant: Date): Date | string =>
      columnKind === 'date' ? this.calendarDay(instant) : instant;
    if (from) {
      query.andWhere(`${column} >= :${paramPrefix}From`, {
        [`${paramPrefix}From`]: bound(this.utcMidnight(from)),
      });
    }
    if (to) {
      const dayAfter = this.utcMidnight(to);
      dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
      query.andWhere(`${column} < :${paramPrefix}DayAfterTo`, {
        [`${paramPrefix}DayAfterTo`]: bound(dayAfter),
      });
    }
  }

  /** The filter's day as sent: a YYYY-MM-DD value parses to UTC midnight. */
  private utcMidnight(date: Date): Date {
    const midnight = new Date(date);
    midnight.setUTCHours(0, 0, 0, 0);
    return midnight;
  }

  private calendarDay(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  async searchApplications(
    searchParam: string,
    page: number,
    pageSize: number,
    filter: Filter,
    filters: {
      id?: string;
      serviceType?: string;
      commonName?: string;
      csapReference?: string;
      siteId?: string;
      siteRiskClassification?: string;
      siteAddress?: string;
      applicationType?: string;
      status?: string;
      staffAssigned?: string;
      priority?: string;
      dateReceivedFrom?: Date;
      dateReceivedTo?: Date;
      lastUpdatedFrom?: Date;
      lastUpdatedTo?: Date;
      dateCompletedFrom?: Date;
      dateCompletedTo?: Date;
      invoiceStatus?: string;
    },
    sortBy: SortByField,
    sortByDir: SortByDirection,
    user: any,
  ): Promise<ApplicationSearchResult> {
    this.loggerService.log(
      `ApplicationSearchService: searchParam: ${searchParam}, page: ${page}, pageSize: ${pageSize}, filter: ${filter}, sortBy: ${sortBy}, sortByDir: ${sortByDir}.`,
    );
    this.loggerService.log(
      `ApplicationSearchService: Logged in user email: ${
        user?.email || 'No email found'
      }.`,
    );

    const result = new ApplicationSearchResult();
    if (page <= 0 || pageSize <= 0) {
      result.error = 'Page and pageSize must be positive integers';
      return result;
    }

    const lowerSearchParam = searchParam.toLowerCase();

    const query = this.applicationRepository.createQueryBuilder('application');
    query
      .leftJoinAndSelect(
        'application.appParticipants',
        'appParticipant',
        '(appParticipant.is_deleted = false OR appParticipant.is_deleted IS NULL)',
      )
      .leftJoinAndSelect('appParticipant.person', 'person')
      .leftJoinAndSelect('appParticipant.participantRole', 'participantRole')
      .leftJoinAndSelect('application.site', 'site')
      .leftJoinAndSelect('application.appType', 'appType')
      .leftJoinAndSelect(
        'application.appStatuses',
        'appStatus',
        'appStatus.is_current = true',
      )
      .leftJoinAndSelect('appStatus.statusType', 'statusType')
      .leftJoinAndSelect('application.appPriorities', 'appPriority')
      .leftJoinAndSelect('appPriority.priority', 'priority')
      .leftJoinAndSelect(
        'application.applicationSubmissions',
        'applicationSubmission',
      );
    query.andWhere('appStatus.isCurrent = :isCurrent', { isCurrent: true });
    query.andWhere(
      new Brackets((qb) => {
        qb.where('CAST(application.id AS TEXT) LIKE :searchParam', {
          searchParam: `%${searchParam}%`,
        })
          .orWhere(
            'LOWER(application.app_description) LIKE LOWER(:searchParam)',
            {
              searchParam: `%${lowerSearchParam}%`,
            },
          )
          .orWhere('LOWER(site.address) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          })
          .orWhere('CAST(application.siteId AS TEXT) LIKE :searchParam', {
            searchParam: `%${searchParam}%`,
          })
          .orWhere('LOWER(appType.description) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          })
          .orWhere('LOWER(statusType.description) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          })
          .orWhere('LOWER(priority.abbrev) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          })
          .orWhere('LOWER(person.firstName) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          })
          .orWhere('LOWER(person.lastName) LIKE LOWER(:searchParam)', {
            searchParam: `%${lowerSearchParam}%`,
          });
      }),
    );

    if (filter && filter.toLowerCase() === Filter.MY_ASSIGNED) {
      query.andWhere('person.email = :email', { email: user.email });
    }

    if (filter && filter.toLowerCase() === Filter.ASSIGNED) {
      query.andWhere('appParticipant.personId IS NOT NULL');
    }

    if (filter === Filter.UNASSIGNED) {
      query.andWhere('appParticipant.personId IS NULL');
    } else if (filter === Filter.COMPLETED) {
      query.andWhere('statusType.abbrev = :completedStatus', {
        completedStatus: 'Closed',
      });
    }

    if (filters) {
      if (filters.id) {
        const ids = filters.id
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean);
        query.andWhere('application.id IN (:...filterIds)', {
          filterIds: ids,
        });
      }

      if (filters.serviceType) {
        query.andWhere(
          'application.application_service_type_id = :filterServiceType',
          { filterServiceType: parseInt(filters.serviceType) },
        );
      }

      if (filters.commonName) {
        query.andWhere('LOWER(site.commonName) LIKE LOWER(:filterCommonName)', {
          filterCommonName: `%${filters.commonName.toLowerCase()}%`,
        });
      }

      if (filters.csapReference) {
        query.andWhere(
          "application.application_specific_data->>'csapReference' ILIKE :filterCsapReference",
          { filterCsapReference: `%${filters.csapReference}%` },
        );
      }

      if (filters.siteId) {
        const siteIds = filters.siteId
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean);
        query.andWhere('application.siteId IN (:...filterSiteIds)', {
          filterSiteIds: siteIds,
        });
      }

      if (filters.siteRiskClassification) {
        query.andWhere(
          "application.application_specific_data->>'siteRiskClassification' ILIKE :filterSiteRiskClassification",
          {
            filterSiteRiskClassification: `%${filters.siteRiskClassification}%`,
          },
        );
      }

      if (filters.siteAddress) {
        query.andWhere('LOWER(site.address) LIKE LOWER(:filterSiteAddress)', {
          filterSiteAddress: `%${filters.siteAddress.toLowerCase()}%`,
        });
      }

      if (filters.applicationType) {
        query.andWhere('application.app_type_id = :filterApplicationType', {
          filterApplicationType: parseInt(filters.applicationType),
        });
      }

      if (filters.status) {
        query.andWhere('LOWER(statusType.description) = LOWER(:filterStatus)', {
          filterStatus: filters.status.trim(),
        });
      }

      if (filters.priority) {
        query.andWhere('LOWER(priority.abbrev) LIKE LOWER(:filterPriority)', {
          filterPriority: `%${filters.priority.toLowerCase()}%`,
        });
      }

      this.applyDateRange(
        query,
        'application.receivedDate',
        'date',
        'dateReceived',
        filters.dateReceivedFrom,
        filters.dateReceivedTo,
      );
      this.applyDateRange(
        query,
        'application.updatedDateTime',
        'timestamp',
        'lastUpdated',
        filters.lastUpdatedFrom,
        filters.lastUpdatedTo,
      );
      this.applyDateRange(
        query,
        'application.endDate',
        'date',
        'dateCompleted',
        filters.dateCompletedFrom,
        filters.dateCompletedTo,
      );

      if (filters.invoiceStatus) {
        // Live invoices are in invoice_v2; `application.invoices` maps the
        // legacy table, which has no status column.
        query.andWhere(
          (qb) =>
            'EXISTS ' +
            qb
              .subQuery()
              .select('1')
              .from(InvoiceV2, 'invoiceV2')
              .where('invoiceV2.applicationId = application.id')
              .andWhere('invoiceV2.invoiceStatus = :filterInvoiceStatus')
              .getQuery(),
          { filterInvoiceStatus: filters.invoiceStatus.toLowerCase() },
        );
      }

      if (filters.staffAssigned) {
        query.andWhere('appParticipant.personId = :staffPersonId', {
          staffPersonId: parseInt(filters.staffAssigned),
        });
      }
    }

    const sortDirection = sortByDir === SortByDirection.DESC ? 'DESC' : 'ASC';
    switch (sortBy) {
      case SortByField.ID:
        query.orderBy('application.id', sortDirection);
        break;
      case SortByField.SITE_ID:
        query.orderBy('application.siteId', sortDirection);
        break;
      case SortByField.SITE_ADDRESS:
        query.orderBy('site.address', sortDirection);
        break;
      case SortByField.APPLICATION_TYPE:
        query.orderBy('appType.description', sortDirection);
        break;
      case SortByField.LAST_UPDATED:
        query.orderBy('application.updatedDateTime', sortDirection);
        break;
      case SortByField.STATUS:
        query.orderBy('statusType.description', sortDirection);
        break;
      case SortByField.PRIORITY:
        query.orderBy('priority.displayOrder', sortDirection, 'NULLS LAST');
        break;
      case SortByField.RECEIVED_DATE:
        query.orderBy('application.receivedDate', sortDirection);
        break;
      case SortByField.DATE_COMPLETED:
        query.orderBy('application.endDate', sortDirection);
        break;
      default:
        this.loggerService.log(`Unsupported sort field: ${sortBy}`);
    }

    let applicationList: Application[] = [];
    let count = 0;
    try {
      [applicationList, count] = await query
        .skip((page - 1) * pageSize)
        .take(pageSize)
        .getManyAndCount();
    } catch (error) {
      this.loggerService.error(
        `ApplicationSearchService: ${error.message}.`,
        error.stack,
      );
      result.error = error.message;
      return result;
    }

    result.applications = applicationList.map((app) => {
      const currentStatus = app.appStatuses?.find((s) => s.isCurrent);
      return {
        id: app.id.toString(),
        siteId: app.siteId?.toString() || '',
        siteAddress: app.site?.address || '',
        applicationType: app.appType?.description || '',
        lastUpdated: app.updatedDateTime.toISOString(),
        status: currentStatus?.statusType?.description || '',
        isResubmitted: this.isResubmittedAfterMoreInfoRequest(
          currentStatus,
          app.applicationSubmissions,
        ),
        staffAssigned: app.appParticipants
          .filter(
            (participant) =>
              participant.participantRole?.abbrev === StaffRoles.CASE_WORKER ||
              participant.participantRole?.abbrev === StaffRoles.MENTOR ||
              participant.participantRole?.abbrev === StaffRoles.SDM,
          )
          .map((participant) => participant.person),
        priority: app.appPriorities?.[0]?.priority?.abbrev || '',
        url: app.id.toString(),
        siteRiskClassification: this.extractStringValue(
          app.applicationSpecificData?.['siteRiskClassification'],
        ),
        csapReference: this.extractStringValue(
          app.applicationSpecificData?.['csapReference'],
        ),
        serviceType: this.extractStringValue(
          app.applicationSpecificData?.['serviceType'],
          true,
        ),
        commonName: app.site?.commonName || '',
        receivedDate: app.receivedDate || null,
        dateCompleted: app.endDate || null,
      };
    });
    result.count = count;
    result.page = page;
    result.pageSize = pageSize;

    this.loggerService.log(
      `ApplicationSearchService: ${result.count} applications found.`,
    );
    return result;
  }

  async searchApplicationsById(
    applicationId: string,
    page: number = 1,
    pageSize: number = 10,
  ): Promise<ApplicationSearchResult> {
    this.loggerService.log(
      `ApplicationSearchService.searchApplicationsById: applicationId: ${applicationId}, page: ${page}, pageSize: ${pageSize}.`,
    );
    const result = new ApplicationSearchResult();

    const query = this.applicationRepository.createQueryBuilder('application');
    query
      .leftJoinAndSelect(
        'application.appParticipants',
        'appParticipant',
        '(appParticipant.is_deleted = false OR appParticipant.is_deleted IS NULL)',
      )
      .leftJoinAndSelect('appParticipant.person', 'person')
      .leftJoinAndSelect('appParticipant.participantRole', 'participantRole')
      .leftJoinAndSelect('application.site', 'site')
      .leftJoinAndSelect('application.appType', 'appType')
      .leftJoinAndSelect(
        'application.appStatuses',
        'appStatus',
        'appStatus.is_current = true',
      )
      .leftJoinAndSelect('appStatus.statusType', 'statusType')
      .leftJoinAndSelect('application.appPriorities', 'appPriority')
      .leftJoinAndSelect('appPriority.priority', 'priority')
      .leftJoinAndSelect(
        'application.applicationSubmissions',
        'applicationSubmission',
      );

    query.skip((page - 1) * pageSize).take(pageSize);
    query.where('CAST(application.id AS TEXT) LIKE :searchParam', {
      searchParam: `%${applicationId}%`,
    });

    const applicationList = await query.getMany();

    result.applications = applicationList.map((app) => {
      const currentStatus = app.appStatuses?.find((s) => s.isCurrent);
      return {
        id: app.id.toString(),
        siteId: app.siteId?.toString() || '',
        siteAddress: app.site?.address || '',
        applicationType: app.appType?.description || '',
        lastUpdated: app.updatedDateTime.toISOString(),
        status: currentStatus?.statusType?.abbrev || '',
        isResubmitted: this.isResubmittedAfterMoreInfoRequest(
          currentStatus,
          app.applicationSubmissions,
        ),
        staffAssigned: app.appParticipants
          .filter(
            (participant) =>
              participant.participantRole?.abbrev === StaffRoles.CASE_WORKER ||
              participant.participantRole?.abbrev === StaffRoles.MENTOR ||
              participant.participantRole?.abbrev === StaffRoles.SDM,
          )
          .map((participant) => participant.person),
        priority: app.appPriorities?.[0]?.priority?.abbrev || '',
        url: app.id.toString(),
        siteRiskClassification: this.extractStringValue(
          app.applicationSpecificData?.['siteRiskClassification'],
        ),
        csapReference: this.extractStringValue(
          app.applicationSpecificData?.['csapReference'],
        ),
        serviceType: this.extractStringValue(
          app.applicationSpecificData?.['serviceType'],
          true,
        ),
        commonName: app.site?.commonName || '',
        receivedDate: app.receivedDate || null,
        dateCompleted: app.endDate || null,
      };
    });

    this.loggerService.log(
      `ApplicationSearchService.searchApplicationsById: ${result.applications.length} applications found.`,
    );

    return result;
  }
}
