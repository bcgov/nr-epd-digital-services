import ModalDialog from '@cats/components/modaldialog/ModalDialog';
import { getNoteFormFields } from '../applicationNotesTableConfig';
import { FC, useState } from 'react';
import { notifyError } from '@cats/components/alert/Alert';
import Form from '@cats/components/form/Form';
import {
  useCreateApplicationNoteMutation,
  useDeleteApplicationNotesMutation,
  useUpdateApplicationNoteMutation,
} from '../Notes.generated';
import { Note } from '../Notes';

interface NoteModalProps {
  noteModal: NoteModalState;
  setNoteModal: (noteModal: NoteModalState) => void;
  applicationId: number;
  refetchTableData: () => void;
  selectedNoteIds: Set<Note['id']>;
}

export type NoteModalState = {
  isOpen: boolean;
  mode: 'add' | 'edit' | 'delete';
  noteData: {
    noteDate: string;
    noteText: string;
    userName: string;
    noteId?: number;
  };
};

export const initialNoteModalState = (): NoteModalState => ({
  isOpen: false,
  mode: 'add',
  noteData: {
    noteDate: '',
    noteText: '',
    userName: '',
  },
});

export const NoteModal: FC<NoteModalProps> = ({
  noteModal,
  setNoteModal,
  applicationId,
  refetchTableData,
  selectedNoteIds,
}) => {
  const [dialogKey, setDialogKey] = useState(0);
  const keepDialogOpen = () => setDialogKey((key) => key + 1);

  const [createApplicationNote, { loading: createNoteLoading }] =
    useCreateApplicationNoteMutation({
      onCompleted: () => {
        refetchTableData();
        setNoteModal(initialNoteModalState());
      },
      onError: () => {
        notifyError('The note could not be saved. Please try again.');
      },
    });

  const [updateApplicationNote, { loading: updateNoteLoading }] =
    useUpdateApplicationNoteMutation({
      onCompleted: () => {
        refetchTableData();
        setNoteModal(initialNoteModalState());
      },
      onError: () => {
        notifyError('The note could not be saved. Please try again.');
      },
    });

  const [deleteApplicationNotes, { loading: deleteNoteLoading }] =
    useDeleteApplicationNotesMutation({
      onCompleted: () => {
        refetchTableData();
        setNoteModal(initialNoteModalState());
      },
      onError: () => {
        notifyError('The notes could not be deleted. Please try again.');
        setNoteModal(initialNoteModalState());
      },
    });

  const handleInputChange = (propertyName: string, value: any) => {
    setNoteModal({
      ...noteModal,
      noteData: {
        ...noteModal.noteData,
        [propertyName]: value,
      },
    });
  };

  const loading = createNoteLoading || updateNoteLoading || deleteNoteLoading;

  const modalHeaderLabel =
    noteModal.mode === 'add'
      ? 'New Note'
      : noteModal.mode === 'edit'
        ? 'Edit Note'
        : 'Delete Note';

  return (
    <>
      {noteModal.isOpen && (
        <ModalDialog
          key={dialogKey}
          headerLabel={modalHeaderLabel}
          saveButtonDisabled={loading}
          cancelButtonDisabled={loading}
          cancelBtnLabel="Cancel"
          saveBtnLabel={noteModal.mode === 'delete' ? 'Confirm' : 'Save Note'}
          validator={() => {
            if (noteModal.mode !== 'delete') {
              if (
                !noteModal.noteData.noteDate ||
                !noteModal.noteData.noteText?.trim()
              ) {
                alert('Note date and note text are required');
                return false;
              }
            }
            return true;
          }}
          closeHandler={(saved) => {
            if (!saved) {
              setNoteModal(initialNoteModalState());
              return;
            }

            keepDialogOpen();

            if (noteModal.mode === 'add') {
              createApplicationNote({
                variables: {
                  applicationId,
                  noteDate: noteModal.noteData.noteDate,
                  noteText: noteModal.noteData.noteText,
                },
              });
            }

            if (noteModal.mode === 'edit' && noteModal.noteData.noteId) {
              updateApplicationNote({
                variables: {
                  noteId: noteModal.noteData.noteId,
                  noteDate: noteModal.noteData.noteDate,
                  noteText: noteModal.noteData.noteText,
                },
              });
            }

            if (noteModal.mode === 'delete') {
              deleteApplicationNotes({
                variables: { noteIds: Array.from(selectedNoteIds) },
              });
            }
          }}
        >
          {noteModal.mode === 'delete' ? (
            <div>Are you sure you want to delete the selected notes?</div>
          ) : (
            <Form
              editMode={true}
              formRows={getNoteFormFields()}
              formData={noteModal.noteData}
              handleInputChange={handleInputChange}
            />
          )}
        </ModalDialog>
      )}
    </>
  );
};
