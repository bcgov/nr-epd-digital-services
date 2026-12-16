import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationSearchService } from './applicationSearch.service';
import { Application } from '../../entities/application.entity';
import { InvoiceV2 } from '../../entities/invoiceV2.entity';
import { LoggerService } from '../../logger/logger.service';
import { Filter } from '../../utilities/enums/application/filter.enum';
import { ApplicationSearchResult } from '../../dto/response/applicationSearchResponse';
import { SortByField } from '../../utilities/enums/application/sortByField.enum';
import { SortByDirection } from '../../utilities/enums/application/sortByDirection.enum';

describe('ApplicationSearchService', () => {
  let service: ApplicationSearchService;
  let repository: Repository<Application>;
  let loggerService: LoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationSearchService,
        {
          provide: getRepositoryToken(Application),
          useClass: Repository,
        },
        {
          provide: LoggerService,
          useValue: {
            log: jest.fn(),
            error: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ApplicationSearchService>(ApplicationSearchService);
    repository = module.get<Repository<Application>>(
      getRepositoryToken(Application),
    );
    loggerService = module.get<LoggerService>(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should search applications with given parameters', async () => {
    const searchParam = 'test';
    const page = 1;
    const pageSize = 10;
    const filter = Filter.UNASSIGNED;
    const sortBy = SortByField.ID;
    const sortByDir = SortByDirection.ASC;

    const mockApplication = new Application();
    mockApplication.id = 1;
    mockApplication.siteId = 1;
    mockApplication.updatedDateTime = new Date();
    mockApplication.appParticipants = [];
    mockApplication.appPriorities = [];
    mockApplication.applicationSpecificData = {
      siteRiskClassification: 'highRisk',
      csapReference: 'CSAP-123',
      serviceType: 'ReportReviews',
    };
    mockApplication.site = {
      address: '123 Test St',
      commonName: 'Test Site',
    } as any;
    mockApplication.appType = {
      description: 'Test Type',
    } as any;
    mockApplication.appStatuses = [{
      isCurrent: true,
      statusType: {
        description: 'Active',
        abbrev: 'ACT',
      },
    }] as any;

    jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockApplication], 1]),
    } as any);

    const result = await service.searchApplications(
      searchParam,
      page,
      pageSize,
      filter,
      {},
      sortBy,
      sortByDir,
      null,
    );

    expect(result).toBeInstanceOf(ApplicationSearchResult);
    expect(result.applications.length).toBe(1);
    expect(result.count).toBe(1);
    expect(result.applications[0].isResubmitted).toBe(false);
    expect(loggerService.log).toHaveBeenNthCalledWith(
      1,
      `ApplicationSearchService: searchParam: ${searchParam}, page: ${page}, pageSize: ${pageSize}, filter: ${filter}, sortBy: ${sortBy}, sortByDir: ${sortByDir}.`,
    );
    expect(loggerService.log).toHaveBeenNthCalledWith(
      3,
      'ApplicationSearchService: 1 applications found.',
    );
  });

  it('should set isResubmitted when PEND and submission updated after status', async () => {
    const statusSetAt = new Date('2024-06-01T10:00:00.000Z');
    const resubmittedAt = new Date('2024-06-02T12:00:00.000Z');

    const mockApplication = new Application();
    mockApplication.id = 7;
    mockApplication.siteId = 1;
    mockApplication.updatedDateTime = resubmittedAt;
    mockApplication.appParticipants = [];
    mockApplication.appPriorities = [];
    mockApplication.applicationSpecificData = {};
    mockApplication.site = { address: '1 Main', commonName: 'Site' } as any;
    mockApplication.appType = { description: 'NOM' } as any;
    mockApplication.appStatuses = [
      {
        isCurrent: true,
        createdDateTime: statusSetAt,
        statusType: {
          description: 'Pending: Information Required',
          abbrev: 'PEND',
        },
      },
    ] as any;
    mockApplication.applicationSubmissions = [
      {
        updatedDateTime: resubmittedAt,
      },
    ] as any;

    jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockApplication], 1]),
    } as any);

    const result = await service.searchApplications(
      '',
      1,
      10,
      Filter.ALL,
      {},
      SortByField.ID,
      SortByDirection.ASC,
      null,
    );

    expect(result.applications[0].isResubmitted).toBe(true);
    expect(result.applications[0].status).toBe(
      'Pending: Information Required',
    );
  });

  it('should filter applications by MY_ASSIGNED filter with user email', async () => {
    const searchParam = 'test';
    const page = 1;
    const pageSize = 10;
    const filter = Filter.MY_ASSIGNED;
    const sortBy = SortByField.ID;
    const sortByDir = SortByDirection.ASC;
    const user = { email: 'test@example.com' };

    const mockApplication = new Application();
    mockApplication.id = 1;
    mockApplication.siteId = 1;
    mockApplication.updatedDateTime = new Date();
    mockApplication.appParticipants = [];
    mockApplication.appPriorities = [];
    mockApplication.applicationSpecificData = {
      siteRiskClassification: 'highRisk',
      csapReference: 'CSAP-123',
      serviceType: 'ReportReviews',
    };
    mockApplication.site = {
      address: '123 Test St',
      commonName: 'Test Site',
    } as any;
    mockApplication.appType = {
      description: 'Test Type',
    } as any;
    mockApplication.appStatuses = [{
      isCurrent: true,
      statusType: {
        description: 'Active',
        abbrev: 'ACT',
      },
    }] as any;

    const queryBuilderMock = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockApplication], 1]),
    };

    jest
      .spyOn(repository, 'createQueryBuilder')
      .mockReturnValue(queryBuilderMock as any);

    const result = await service.searchApplications(
      searchParam,
      page,
      pageSize,
      filter,
      {},
      sortBy,
      sortByDir,
      user,
    );

    expect(result).toBeInstanceOf(ApplicationSearchResult);
    expect(result.applications.length).toBe(1);
    expect(result.count).toBe(1);

    // Verify that the user email filter was applied
    expect(queryBuilderMock.andWhere).toHaveBeenCalledWith(
      'person.email = :email',
      { email: 'test@example.com' },
    );

    // Verify the user email log was called
    expect(loggerService.log).toHaveBeenNthCalledWith(
      2,
      'ApplicationSearchService: Logged in user email: test@example.com.',
    );
  });

  it('should throw an error if search fails', async () => {
    jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockImplementation(() => {
        throw new Error('Test error');
      }),
    } as any);

    const result = await service.searchApplications(
      'test query',
      1,
      10,
      Filter.ALL,
      {},
      SortByField.ID,
      SortByDirection.ASC,
      null,
    );
    expect(result).toBeInstanceOf(ApplicationSearchResult);
    expect(result.error).toBe('Test error');
  });

  it('should filter applications by serviceType using application_service_type_id', async () => {
    const mockApplication = new Application();
    mockApplication.id = 1;
    mockApplication.siteId = 1;
    mockApplication.updatedDateTime = new Date();
    mockApplication.appParticipants = [];
    mockApplication.appPriorities = [];
    mockApplication.applicationSpecificData = {};
    mockApplication.site = {
      address: '123 Test St',
      commonName: 'Test Site',
    } as any;
    mockApplication.appType = { description: 'Test Type' } as any;
    mockApplication.appStatuses = [{
      isCurrent: true,
      statusType: { description: 'Active', abbrev: 'ACT' },
    }] as any;

    const queryBuilderMock = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockApplication], 1]),
    };

    jest
      .spyOn(repository, 'createQueryBuilder')
      .mockReturnValue(queryBuilderMock as any);

    await service.searchApplications(
      '',
      1,
      10,
      Filter.ALL,
      { serviceType: '5' },
      SortByField.ID,
      SortByDirection.ASC,
      null,
    );

    expect(queryBuilderMock.andWhere).toHaveBeenCalledWith(
      'application.application_service_type_id = :filterServiceType',
      { filterServiceType: 5 },
    );
  });

  describe('status filter', () => {
    const runWithFilters = async (filters: Record<string, unknown>) => {
      const andWhere = jest.fn().mockReturnThis();
      const builder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere,
        orWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      jest
        .spyOn(repository, 'createQueryBuilder')
        .mockReturnValue(builder as any);
      const result = await service.searchApplications(
        '',
        1,
        10,
        Filter.ALL,
        filters as any,
        SortByField.ID,
        SortByDirection.ASC,
        null,
      );
      return { andWhere, result };
    };

    const callsMentioning = (andWhere: jest.Mock, text: string) =>
      andWhere.mock.calls.filter(
        ([condition]) =>
          typeof condition === 'string' && condition.includes(text),
      );

    it('matches a status exactly, so "Invoice" does not match "Invoice Sent - Awaiting Payment"', async () => {
      const { andWhere } = await runWithFilters({ status: 'Invoice' });
      expect(callsMentioning(andWhere, 'statusType.description')).toEqual([
        [
          'LOWER(statusType.description) = LOWER(:filterStatus)',
          { filterStatus: 'Invoice' },
        ],
      ]);
    });
  });

  it('should filter applications by applicationType using app_type_id', async () => {
    const mockApplication = new Application();
    mockApplication.id = 1;
    mockApplication.siteId = 1;
    mockApplication.updatedDateTime = new Date();
    mockApplication.appParticipants = [];
    mockApplication.appPriorities = [];
    mockApplication.applicationSpecificData = {};
    mockApplication.site = {
      address: '123 Test St',
      commonName: 'Test Site',
    } as any;
    mockApplication.appType = { description: 'Test Type' } as any;
    mockApplication.appStatuses = [{
      isCurrent: true,
      statusType: { description: 'Active', abbrev: 'ACT' },
    }] as any;

    const queryBuilderMock = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockApplication], 1]),
    };

    jest
      .spyOn(repository, 'createQueryBuilder')
      .mockReturnValue(queryBuilderMock as any);

    await service.searchApplications(
      '',
      1,
      10,
      Filter.ALL,
      { applicationType: '3' },
      SortByField.ID,
      SortByDirection.ASC,
      null,
    );

    expect(queryBuilderMock.andWhere).toHaveBeenCalledWith(
      'application.app_type_id = :filterApplicationType',
      { filterApplicationType: 3 },
    );
  });

  describe('invoice status filter', () => {
    const runWithFilters = async (filters: Record<string, unknown>) => {
      const andWhere = jest.fn().mockReturnThis();
      const builder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere,
        orWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      jest
        .spyOn(repository, 'createQueryBuilder')
        .mockReturnValue(builder as any);
      const result = await service.searchApplications(
        '',
        1,
        10,
        Filter.ALL,
        filters as any,
        SortByField.ID,
        SortByDirection.ASC,
        null,
      );
      return { andWhere, result };
    };

    it('filters by invoice status through invoice_v2', async () => {
      const { andWhere, result } = await runWithFilters({
        invoiceStatus: 'Sent',
      });
      expect(result.error).toBeUndefined();
      const invoiceCall = andWhere.mock.calls.find(
        ([, params]) => params && 'filterInvoiceStatus' in params,
      );
      expect(invoiceCall[1]).toEqual({ filterInvoiceStatus: 'sent' });

      const subQuery = {
        select: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getQuery: jest.fn().mockReturnValue('(SELECT 1)'),
      };
      const sql = invoiceCall[0]({ subQuery: () => subQuery });
      expect(sql).toBe('EXISTS (SELECT 1)');
      expect(subQuery.from).toHaveBeenCalledWith(InvoiceV2, 'invoiceV2');
      expect(subQuery.andWhere).toHaveBeenCalledWith(
        'invoiceV2.invoiceStatus = :filterInvoiceStatus',
      );
    });
  });

  describe('searchApplicationsById', () => {
    it('should search applications by ID with default pagination', async () => {
      const applicationId = '123';
      const mockApplication = new Application();
      mockApplication.id = 123;
      mockApplication.siteId = 1;
      mockApplication.updatedDateTime = new Date();
      mockApplication.appParticipants = [];
      mockApplication.appPriorities = [];
      mockApplication.applicationSpecificData = {
        siteRiskClassification: 'highRisk',
        csapReference: 'CSAP-123',
        serviceType: 'ReportReviews',
      };
      mockApplication.site = {
        address: '123 Test St',
        commonName: 'Test Site',
      } as any;
      mockApplication.appType = {
        description: 'Test Type',
      } as any;
      mockApplication.appStatuses = [{
        isCurrent: true,
        statusType: {
          description: 'Active',
          abbrev: 'ACT',
        },
      }] as any;

      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockApplication]),
      } as any);

      const result = await service.searchApplicationsById(applicationId);

      expect(result).toBeInstanceOf(ApplicationSearchResult);
      expect(result.applications.length).toBe(1);
      expect(result.applications[0].id).toBe('123');
    });

    it('should search applications by ID with custom pagination', async () => {
      const applicationId = '123';
      const page = 2;
      const pageSize = 5;
      const mockApplication = new Application();
      mockApplication.id = 123;
      mockApplication.siteId = 1;
      mockApplication.updatedDateTime = new Date();
      mockApplication.appParticipants = [];
      mockApplication.appPriorities = [];

      const queryBuilderMock = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockApplication]),
      };

      jest
        .spyOn(repository, 'createQueryBuilder')
        .mockReturnValue(queryBuilderMock as any);

      const result = await service.searchApplicationsById(
        applicationId,
        page,
        pageSize,
      );

      expect(result).toBeInstanceOf(ApplicationSearchResult);
      expect(queryBuilderMock.skip).toHaveBeenCalledWith((page - 1) * pageSize);
      expect(queryBuilderMock.take).toHaveBeenCalledWith(pageSize);
    });

    it('should return empty result when no applications found', async () => {
      const applicationId = '999';

      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      } as any);

      const result = await service.searchApplicationsById(applicationId);

      expect(result).toBeInstanceOf(ApplicationSearchResult);
      expect(result.applications).toHaveLength(0);
    });
  });

  describe('date filters', () => {
    const runWithFilters = async (filters: Record<string, unknown>) => {
      const andWhere = jest.fn().mockReturnThis();
      const builder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere,
        orWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      jest
        .spyOn(repository, 'createQueryBuilder')
        .mockReturnValue(builder as any);
      const result = await service.searchApplications(
        '',
        1,
        10,
        Filter.ALL,
        filters as any,
        SortByField.ID,
        SortByDirection.ASC,
        null,
      );
      return { andWhere, result };
    };

    const callsMentioning = (andWhere: jest.Mock, text: string) =>
      andWhere.mock.calls.filter(
        ([condition]) =>
          typeof condition === 'string' && condition.includes(text),
      );

    it('filters by a received-from date alone', async () => {
      const from = new Date('2026-12-01T00:00:00.000Z');
      const { andWhere } = await runWithFilters({ dateReceivedFrom: from });
      const calls = callsMentioning(andWhere, 'application.receivedDate');
      expect(calls).toEqual([
        [
          'application.receivedDate >= :dateReceivedFrom',
          { dateReceivedFrom: '2026-12-01' },
        ],
      ]);
    });

    it('filters by a received-to date alone, through the end of that day', async () => {
      const to = new Date('2026-12-01T00:00:00.000Z');
      const { andWhere } = await runWithFilters({ dateReceivedTo: to });
      const calls = callsMentioning(andWhere, 'application.receivedDate');
      expect(calls).toEqual([
        [
          'application.receivedDate < :dateReceivedDayAfterTo',
          { dateReceivedDayAfterTo: '2026-12-02' },
        ],
      ]);
    });

    it('bounds last-updated by UTC-midnight instants, as the list shows it', async () => {
      const { andWhere } = await runWithFilters({
        lastUpdatedFrom: new Date('2026-01-01T00:00:00.000Z'),
        lastUpdatedTo: new Date('2026-01-31T00:00:00.000Z'),
      });
      expect(callsMentioning(andWhere, 'application.updatedDateTime')).toEqual([
        [
          'application.updatedDateTime >= :lastUpdatedFrom',
          { lastUpdatedFrom: new Date('2026-01-01T00:00:00.000Z') },
        ],
        [
          'application.updatedDateTime < :lastUpdatedDayAfterTo',
          { lastUpdatedDayAfterTo: new Date('2026-02-01T00:00:00.000Z') },
        ],
      ]);
    });

    it('applies both bounds of the last-updated and completed ranges', async () => {
      const { andWhere } = await runWithFilters({
        lastUpdatedFrom: new Date('2026-01-01T00:00:00.000Z'),
        lastUpdatedTo: new Date('2026-01-31T00:00:00.000Z'),
        dateCompletedTo: new Date('2026-02-28T00:00:00.000Z'),
      });
      expect(
        callsMentioning(andWhere, 'application.updatedDateTime'),
      ).toHaveLength(2);
      expect(callsMentioning(andWhere, 'application.endDate')).toHaveLength(1);
    });
  });
});
