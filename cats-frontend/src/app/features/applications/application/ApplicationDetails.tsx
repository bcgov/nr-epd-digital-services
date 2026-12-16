import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useLocation, useNavigate, useParams, Outlet } from 'react-router-dom';
import PageContainer from '../../../components/simple/PageContainer';
import NavigationPills from '../../../components/navigation/navigationpills/NavigationPills';
import CustomLabel from '../../../components/simple/CustomLabel';
import NavigationBar from '../../../components/navigation-bar/NavigationBar';
import Actions from '../../../components/action/Actions';
import { useGetHeaderDetailsByApplicationIdQuery } from './ApplicationDetails.generated';
import styles from './ApplicationDetails.module.css';
import LoadingOverlay from '../../../components/loader/LoadingOverlay';
import cx from 'classnames';
import { getApplicationNavigationItems } from '../../navigation/NavigationPillsConfig';
import {
  ApplicationAction,
  buildApplicationExportPdfTitle,
  buildSiteRegistryEditTabUrl,
  getApplicationActionItems,
  getSiteRegistryTabForAction,
  printApplicationFormAsPdf,
} from './ApplicationActionsConfig';
import { notifyError } from '../../../components/alert/Alert';
import {
  buildApplicationBackLocation,
  type ApplicationDetailsLocationState,
} from './applicationBackLocation';

const ApplicationDetails = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const locationState =
    (location.state as ApplicationDetailsLocationState | null) ?? null;
  const fromScreen = locationState?.from || 'Applications'; // Default to "Unknown Screen" if no state is passed
  const fromScreenRef = useRef(fromScreen);
  const applicationsListSearchRef = useRef(
    typeof locationState?.applicationsListSearch === 'string'
      ? locationState.applicationsListSearch
      : '',
  );
  const applicationId = parseInt(id, 10);
  const [isVisible, setIsVisible] = useState(false);

  const { data, loading } = useGetHeaderDetailsByApplicationIdQuery({
    variables: {
      applicationId,
    },
    skip: !applicationId,
  });

  const application = data?.getApplicationDetailsById.data;

  const tabItems = useMemo(
    () => getApplicationNavigationItems(application?.appType),
    [application?.appType],
  );

  const actionItems = useMemo(
    () => getApplicationActionItems(application?.appType),
    [application?.appType],
  );

  const onClickBackButton = () => {
    navigate(
      buildApplicationBackLocation(
        fromScreenRef.current,
        applicationsListSearchRef.current,
      ),
    );
  };

  const handleActionClick = useCallback(
    (value: string) => {
      if (value === ApplicationAction.EXPORT_PDF) {
        const printRoot = document.querySelector('.application-print-root');
        if (!printRoot) {
          notifyError('Open the Application tab to export the form as PDF.');
          return;
        }
        if (printRoot.querySelector('.error-container')) {
          notifyError('Application form is not available to export.');
          return;
        }
        printApplicationFormAsPdf(
          buildApplicationExportPdfTitle(
            application?.id ?? applicationId,
            application?.appType?.description,
          ),
        );
        return;
      }

      const tab = getSiteRegistryTabForAction(value);
      if (!tab) {
        return;
      }

      const linkedSiteId = application?.siteId;
      if (linkedSiteId == null) {
        notifyError(
          'This application has no Site ID. Create or link a site in Site Registry first, then try again.',
        );
        return;
      }

      const url = buildSiteRegistryEditTabUrl({
        siteId: linkedSiteId,
        tab,
        applicationId: application?.id ?? applicationId,
      });
      if (!url) {
        notifyError(
          'Site Registry URL is not configured. Contact support or check VITE_SITE_REGISTRY_URL.',
        );
        return;
      }

      window.open(url, '_blank', 'noopener,noreferrer');
    },
    [
      application?.appType?.description,
      application?.id,
      application?.siteId,
      applicationId,
    ],
  );

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY; // Get current scroll position
      const threshold = 50; // Set a custom threshold, for example, 100px
      if (
        scrollPosition === 0 ||
        scrollPosition === undefined ||
        scrollPosition <= 5
      ) {
        setIsVisible(false);
        return;
      }

      if (scrollPosition > threshold && !isVisible) {
        setIsVisible(true); // Show header after scrolling past 100px
      } else if (scrollPosition <= threshold && isVisible) {
        setIsVisible(false); // Hide header when scrolling back up
      }
    };

    window.addEventListener('scroll', handleScroll);

    // Cleanup event listener on component unmount
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isVisible]); // Depend on `isVisible` so we update when visibility changes

  const appId = application?.id?.toString() ?? '';
  const appDescription = application?.appType?.description ?? '';
  const { siteId, siteAddress, siteCity } = application || {};
  const parts: string[] = [];

  // Add (siteId) — assuming it's a number or string
  if (siteId !== null && siteId !== undefined) {
    parts.push(`(${siteId})`);
  }

  // Prepare address and city block
  const locationParts: string[] = [];

  if (siteAddress && String(siteAddress).trim()) {
    locationParts.push(String(siteAddress).trim());
  }

  if (siteCity && String(siteCity).trim()) {
    locationParts.push(String(siteCity).trim());
  }

  // Join address + city with comma
  const siteLocation = locationParts.join(', ');

  // Push to main parts array if location is present
  if (siteLocation) {
    parts.push(siteLocation);
  }

  const siteDescription: string = parts.join(' ');
  const showNavigationBar = isVisible && id;

  const navigationBarText =
    (appId || appDescription || siteDescription) && showNavigationBar ? (
      <div className="d-flex flex-column gap-1">
        {(appId || appDescription) && (
          <div>
            <span className={styles.applicationIdLbl}>
              Application ID:{' '}
              <span className={styles.applicationIdValue}>{appId}</span>
            </span>
            <span className={cx(styles.customDot, 'px-2')}>•</span>
            <span
              className={cx(styles.applicationTypeLbl, styles.applicationLbl)}
            >
              {appDescription}
            </span>
          </div>
        )}
        {siteDescription && (
          <div>
            <span
              className={cx(
                styles.applicationAddressLbl,
                styles.applicationLbl,
              )}
            >
              {siteDescription}
            </span>
          </div>
        )}
      </div>
    ) : null;

  if (loading) {
    return <LoadingOverlay loading={loading} />;
  }

  return (
    <div className={styles.applicationDetailContainer}>
      <NavigationBar
        isVisible={isVisible}
        onClickBackButton={onClickBackButton}
        backButtonProps={{ variant: 'secondary' }}
        backButtonText={`Back to ${fromScreenRef.current}`}
        navigationBarText={navigationBarText}
      />
      <PageContainer
        customContainerClass={styles.applicationPageContainer}
        role="details"
      >
        {(appId || appDescription || siteDescription) && (
          <div className={`gap-3 row ${isVisible ? 'invisible' : ''}`}>
            {(appId || appDescription) && (
              <div className="d-flex flex-column gap-1 flex-wrap">
                {appId && (
                  <span className={styles.applicationIdLbl}>
                    Application ID:{' '}
                    <span className={styles.applicationIdValue}>{appId}</span>
                  </span>
                )}
                {appDescription && (
                  <CustomLabel label={appDescription} labelType="b-h1" />
                )}
              </div>
            )}
            {siteDescription && (
              <CustomLabel label={siteDescription} labelType="r-h5" />
            )}
          </div>
        )}
        <NavigationPills
          items={tabItems}
          actions={
            <Actions
              label="Actions"
              items={actionItems}
              onItemClick={handleActionClick}
            />
          }
        />
        <div className="mt-4">
          <Outlet />
        </div>
      </PageContainer>
    </div>
  );
};

export default ApplicationDetails;
