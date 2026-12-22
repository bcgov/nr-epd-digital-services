import { XmarkIcon } from '../../components/common/icon';
import { FormFieldType } from '../../components/input-controls/IFormField';
import { ColumnSize, TableColumn } from '../../components/table/TableColumn';
import { RequestStatus } from '../../helpers/requests/status';
import CustomProgressBar from '../../components/progress-bar/progressBar';

export const GetConfig = ({
  setSearchParam,
  options,
  filteredOptions,
  rolesOptions,
}: {
  setSearchParam: (term: string) => void;
  options: [{ key: string; value: string }] | undefined;
  filteredOptions: [{ key: string; value: string }] | undefined;
  rolesOptions: [{ key: string; value: string }] | undefined;
}) => {
  const staffColumnInternal: TableColumn[] = [
    {
      id: 1,
      displayName: 'Staff Member',
      active: true,
      graphQLPropertyName: 'personId',
      columnSize: ColumnSize.Small,
      customHeaderCss: 'assign-staff-col align-middle',
      displayType: {
        type: FormFieldType.DropDownWithSearch,
        label: '',
        isLabel: false,
        graphQLPropertyName: 'personId',
        placeholder: 'Search Staff',
        isLoading: RequestStatus.idle,
        value: '',
        colSize: 'col-lg-6 col-md-6 col-sm-12',
        customLabelCss: 'custom-participant-lbl-text',
        customInputTextCss: 'custom-participant-input-text',
        customEditLabelCss: 'custom-participant-edit-label',
        customEditInputTextCss: 'custom-participant-edit-input',
        customPlaceholderCss: 'custom-participant-search-placeholder',
        customMenuMessage: <span>Please select site participant name:</span>,
        tableMode: true,
        options: options || [],
        filteredOptions: filteredOptions || [],
        handleSearch: setSearchParam,
        validation: {
          required: true,
          customMessage: 'Staff Member is required.',
        },
      },
    },
    {
      id: 7,
      displayName: 'Current Assignments',
      active: true,
      graphQLPropertyName: 'currentCapacity',
      columnSize: ColumnSize.Small,
      customHeaderCss: 'assign-capacity-col align-middle',
      displayType: {
        type: FormFieldType.Label,
        label: '',
        graphQLPropertyName: 'currentCapacity',
        value: '',
        colSize: 'col-lg-12 col-md-12 col-sm-12',
        customInputTextCss: 'custom-staff-edit-lbl',
        tableMode: true,
      },
      renderCell: (value: any, row: any) => {
        return <CustomProgressBar inputValue={value} />;
      },
    },
    {
      id: 2,
      displayName: 'Role',
      active: true,
      graphQLPropertyName: 'roleId',
      columnSize: ColumnSize.Small,
      customHeaderCss: 'assign-role-col align-middle',
      displayType: {
        type: FormFieldType.DropDown,
        label: '',
        graphQLPropertyName: 'roleId',
        placeholder: 'Select Role',
        value: '',
        options: rolesOptions || [],
        colSize: 'col-lg-6 col-md-6 col-sm-12',
        customLabelCss: 'custom-participant-lbl-text',
        customInputTextCss: 'custom-participant-input-text',
        customEditLabelCss: 'custom-participant-edit-label',
        customEditInputTextCss:
          'custom-participant-edit-input assign-role-select',
        tableMode: true,
        customInfoMessage: null,
        validation: {
          required: true,
          customMessage: 'Role(s) is required.',
        },
      },
    },
    {
      id: 3,
      displayName: 'Start Date',
      active: true,
      graphQLPropertyName: 'startDate',
      columnSize: ColumnSize.Small,
      customHeaderCss: 'assign-date-col align-middle',
      displayType: {
        type: FormFieldType.Date,
        graphQLPropertyName: 'startDate',
        label: '',
        placeholder: 'MM/DD/YY',
        value: '',
        colSize: 'col-lg-6 col-md-6 col-sm-12',
        customLabelCss: 'custom-participant-lbl-text',
        customInputTextCss: 'custom-participant-input-text',
        customEditLabelCss: 'custom-participant-edit-label',
        customEditInputTextCss:
          'custom-participant-edit-input assign-date-input',
        tableMode: true,
        validation: {
          required: true,
          customMessage: 'Start Date is required.',
        },
      },
    },
    {
      id: 4,
      displayName: 'End Date',
      active: true,
      graphQLPropertyName: 'endDate',
      columnSize: ColumnSize.Small,
      customHeaderCss: 'assign-date-col align-middle',
      displayType: {
        type: FormFieldType.Date,
        graphQLPropertyName: 'endDate',
        label: '',
        placeholder: 'MM/DD/YY',
        value: '',
        colSize: 'col-lg-6 col-md-6 col-sm-12',
        customLabelCss: 'custom-participant-lbl-text',
        customInputTextCss: 'custom-participant-input-text',
        customEditLabelCss: 'custom-participant-edit-label',
        customEditInputTextCss:
          'custom-participant-edit-input assign-date-input',
        tableMode: true,
      },
    },
    {
      id: 6,
      displayName: 'Actions',
      active: true,
      graphQLPropertyName: 'remove',
      displayType: {
        type: FormFieldType.IconButton,
        label: 'Remove',
        placeholder: '',
        graphQLPropertyName: 'remove',
        tableMode: true,
        customIcon: <XmarkIcon />,
        customLinkValue: 'Remove',
        customLabelCss: '',
        customInputTextCss: 'primary-icon-button',
        value: 'Remove',
        customContainerCss: 'custom-assignment-column-position',
      },
      columnSize: ColumnSize.XtraSmall,
      customHeaderCss: 'custom-assignment-column-position',
    },
  ];

  return {
    staffColumnInternal,
  };
};

export default GetConfig;
