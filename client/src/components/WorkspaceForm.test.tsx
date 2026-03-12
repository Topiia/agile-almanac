import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import WorkspaceForm from './WorkspaceForm';

describe('WorkspaceForm - Submission Protection', () => {
  const mockOnClose = jest.fn();
  const mockOnSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should disable submit button during submission', () => {
    render(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
        isLoading={true}
      />
    );

    const submitButton = screen.getByRole('button', { name: /saving/i });
    expect(submitButton).toBeDisabled();
  });

  it('should prevent double submission when form is submitted', async () => {
    render(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    const nameInput = screen.getByLabelText(/workspace name/i);
    const submitButton = screen.getByRole('button', { name: /create/i });

    // Fill in the form
    fireEvent.change(nameInput, { target: { value: 'Test Workspace' } });

    // Submit the form
    fireEvent.click(submitButton);

    // Verify onSubmit was called once
    expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    expect(mockOnSubmit).toHaveBeenCalledWith({
      name: 'Test Workspace',
      description: '',
    });

    // Try to submit again immediately (should be prevented by internal isSubmitting state)
    fireEvent.click(submitButton);

    // Should still only be called once
    expect(mockOnSubmit).toHaveBeenCalledTimes(1);
  });

  it('should disable all form inputs during submission', () => {
    render(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
        isLoading={true}
      />
    );

    const nameInput = screen.getByLabelText(/workspace name/i);
    const descriptionInput = screen.getByLabelText(/description/i);
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const submitButton = screen.getByRole('button', { name: /saving/i });

    expect(nameInput).toBeDisabled();
    expect(descriptionInput).toBeDisabled();
    expect(cancelButton).toBeDisabled();
    expect(submitButton).toBeDisabled();
  });

  it('should reset isSubmitting state when form reopens', () => {
    const { rerender } = render(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    const nameInput = screen.getByLabelText(/workspace name/i);
    fireEvent.change(nameInput, { target: { value: 'Test Workspace' } });

    const submitButton = screen.getByRole('button', { name: /create/i });
    fireEvent.click(submitButton);

    // Close and reopen the form
    rerender(
      <WorkspaceForm
        isOpen={false}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    rerender(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    // Form should be enabled again
    const newSubmitButton = screen.getByRole('button', { name: /create/i });
    expect(newSubmitButton).not.toBeDisabled();
  });

  it('should not submit if validation fails', () => {
    render(
      <WorkspaceForm
        isOpen={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    const submitButton = screen.getByRole('button', { name: /create/i });

    // Try to submit without filling in required field
    fireEvent.click(submitButton);

    // Should not call onSubmit
    expect(mockOnSubmit).not.toHaveBeenCalled();

    // Should show validation error
    expect(screen.getByText(/workspace name is required/i)).toBeInTheDocument();
  });
});
