import { useEffect, useState } from 'react';
import './Dashboard.css';
import PageContainer from '../../components/simple/PageContainer';
import Widget from '../../components/widget/Widget';
import { getUser } from '../../helpers/utility';
import {
  useGetApplicationsQuery,
  useGetRecentViewedApplicationsQuery,
} from './graphql/dashboard.generated';
import { Link } from 'react-router-dom';
import { Button } from '../../components/button/Button';
import { FileCirclePlusIcon } from '../../components/common/icon';
import { actionRequiredColumns } from './DashboardConfig';
import { DashboardWidgetProps } from './IDashboard';
import { RequestStatus } from '../../helpers/requests/status';

/**
 * Keep the first row for each application.
 * The API returns newest-first. A repeated application id is an older visit.
 */
export function latestViewPerApplication<
  T extends { applicationId?: number | null },
>(applications: T[]): T[] {
  const seen = new Set<string>();
  return applications.filter((application) => {
    if (application?.applicationId == null) {
      return true;
    }
    const key = String(application.applicationId);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function recentCardLabel(application: {
  applicationId?: number | null;
  applicationType?: string | null;
  siteId?: number | string | null;
  address?: string | null;
}): string {
  const parts = [
    application?.applicationType?.trim() || '',
    application?.siteId != null ? String(application.siteId).trim() : '',
    application?.address?.trim() || '',
  ].filter((part) => part.length > 0);

  if (parts.length > 0) {
    return parts.join(', ');
  }
  if (application?.applicationId != null) {
    return `Application ${application.applicationId}`;
  }
  return 'Recent application';
}

/**
 * A widget that displays a list of cards.
 * The cards are clickable and when clicked, the `onButtonClick` callback is called with the application data as an argument.
 * @param {{title: string, data: any[], onButtonClick: (card: any) => void}} props
 * @return {JSX.Element}
 */
export const DashboardCardsWidget: React.FC<DashboardWidgetProps> = ({
  title,
  data,
  onButtonClick,
}) => {
  return (
    <Widget
      // Hide the table
      hideTable={true}
      // Set the title
      title={title}
      // Set a custom CSS class for the label container
      widgetLabelContainerCss={'custom-dashboard-widget-lbl'}
    >
      {/* If there are applications, render them as cards */}
      {data && data.length > 0 ? (
        <div className="dashboard-card-container">
          {latestViewPerApplication([...data]).map(
            (application: any, index: number) => {
              const label = recentCardLabel(application);
              return (
                <Link
                  key={application?.applicationId ?? `recent-${index}`}
                  className="dashboard-card"
                  to={`/applications/${application?.applicationId}`}
                  state={{ from: 'Dashboard' }}
                  aria-label={label}
                  onClick={() => onButtonClick?.(application)}
                >
                  <div className="dashboard-card-title">
                    {application?.applicationType?.trim() || ''}
                  </div>
                  <div className="dashboard-card-id">
                    {application?.siteId || ''}
                  </div>
                  <div className="dashboard-card-address">
                    {application?.address?.trim() || ''}
                  </div>
                </Link>
              );
            },
          )}
        </div>
      ) : (
        /* If there are no applications, display a message */
        <div className="dashboard-error-container">
          <div className="dashboard-error-message">
            <p className="dashboard-error-details">
              No recent applications visited by user.
            </p>
          </div>
        </div>
      )}
    </Widget>
  );
};

/**
 * A widget that displays a table with action required applications.
 * @param {{title: string, columns: any[], loading: RequestStatus, data: any[]}} props
 * @return {JSX.Element}
 */
export const DashboardActionRequiredWidget: React.FC<DashboardWidgetProps> = ({
  title,
  columns,
  loading,
  data,
}) => {
  return (
    <Widget
      // Set the title for the widget
      title={title}
      // Set the columns for the table
      tableColumns={columns || []}
      // Set the loading state for the table
      tableIsLoading={loading}
      // Set the data for the table
      tableData={data}
      // Hide the table
      hideTable={false}
      // Set a custom CSS class for the label container
      widgetLabelContainerCss={'custom-dashboard-widget-lbl'}
      // Set a custom filter for the widget
      filter={
        <div className="d-flex justify-content-end">
          <Link to="/applications" className="dashboard-view-all-link">
            View All
          </Link>
        </div>
      }
    />
  );
};

/**
 * The main dashboard component.
 * @return {JSX.Element} The dashboard page content.
 */
const Dashboard = () => {
  const loggedInUser = getUser();
  const [name, setName] = useState('');

  /**
   * Fetch the recent viewed applications.
   * Using the `cache-and-network` fetch policy to force a server fetch on each mount.
   */
  const { data: recentViewedData, loading: recentViewedLoading } =
    useGetRecentViewedApplicationsQuery({
      fetchPolicy: 'cache-and-network', // <-- Force server fetch on each mount
    });

  /**
   * Fetch the action required applications.
   * Using the `cache-and-network` fetch policy to force a server fetch on each mount.
   */
  const { data: actionRequiredData, loading: actionRequiredLoading } =
    useGetApplicationsQuery({
      fetchPolicy: 'cache-and-network', // <-- Force server fetch on each mount
    });

  useEffect(() => {
    // Set the user's name
    loggedInUser
      ? setName(', ' + loggedInUser?.profile.given_name + ' ')
      : setName('');
  }, [loggedInUser]);

  return (
    <PageContainer role="Dashboard">
      <h1 className="dashboard-title">Welcome{name}</h1>
      {/* TODO: Uncomment button to create a new site in future */}
      {/* <Button
        className="dashboard-btn justify-content-center"
        variant="primary"
        size="medium"
        onClick={() => {}}
      >
        <span className="dashboard-btn-icon">
          <FileCirclePlusIcon />
        </span>
        <span className="dashboard-btn-text">Create New Site</span>
      </Button> */}
      {/* Display the recent viewed applications widget */}
      {!recentViewedLoading && (
        <DashboardCardsWidget
          data={recentViewedData?.getRecentViewedApplications?.data || []}
          title={'Recent'}
        />
      )}
      {/* Display the action required applications widget */}
      <DashboardActionRequiredWidget
        data={actionRequiredData?.getApplications?.data || []}
        title={'Action Required'}
        columns={actionRequiredColumns}
        loading={
          actionRequiredLoading ? RequestStatus.loading : RequestStatus.success
        }
      />
    </PageContainer>
  );
};

export default Dashboard;
