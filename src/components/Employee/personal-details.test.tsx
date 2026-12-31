import { fireEvent, render, screen } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { config } from 'src/helpers/config';
import { PersonalDetailsSection } from './personal-details.component';

jest.mock('src/api', () => ({
  $api: { profile: { getPersonalDetails: jest.fn() } },
}));

const get = $api.profile.getPersonalDetails as jest.Mock;

describe('Personal details of an employee (M06-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_PROFILES: 'true' });
    get.mockResolvedValue({
      address: null,
      nextOfKin: [
        { name: 'Bola Ade', relationship: 'Brother', phone: '08031234567' },
      ],
      emergencyContact: {
        name: 'Chioma Obi',
        relationship: 'Sister',
        phone: '08031112222',
      },
    });
  });

  afterAll(() => config.setEnv({}));

  it('is not there while the switch is off', () => {
    config.setEnv({});
    const { container } = render(<PersonalDetailsSection employeeId="e-1" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('asks for them only when somebody wants to look', async () => {
    render(<PersonalDetailsSection employeeId="e-1" />);
    expect(get).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(
      await screen.findByText('Chioma Obi (Sister), 08031112222'),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('e-1');
    expect(
      screen.getByText('Bola Ade (Brother), 08031234567'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not added')).toBeInTheDocument();
  });

  it('clears them for the next employee', async () => {
    const { rerender } = render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );
    await screen.findByText(/Chioma Obi/);
    rerender(<PersonalDetailsSection employeeId="e-2" />);

    expect(screen.queryByText(/Chioma Obi/)).not.toBeInTheDocument();
  });

  it('says so when they do not load', async () => {
    get.mockRejectedValue(new HttpError('Not found', 404, {}));
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(
      await screen.findByText('Personal details not loaded'),
    ).toBeInTheDocument();
  });

  it('shows the new personal details and education, read only (M06-11)', async () => {
    get.mockResolvedValue({
      address: '12 Bodija Road, Ibadan',
      nextOfKin: [],
      emergencyContact: null,
      dateOfBirth: '1998-07-14',
      maritalStatus: 'married',
      nationality: 'Nigerian',
      stateOfResidence: 'Oyo',
      personalEmail: null,
      education: {
        level: 'degree_hnd',
        school: 'University of Ibadan',
        course: 'Fine art',
        finishedOn: '2020-12',
      },
    });
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(await screen.findByText('July 14, 1998')).toBeInTheDocument();
    expect(screen.getByText('Married')).toBeInTheDocument();
    expect(screen.getByText('Nigerian')).toBeInTheDocument();
    expect(screen.getByText('State of residence')).toBeInTheDocument();
    expect(screen.getByText('Oyo')).toBeInTheDocument();
    expect(screen.getByText('Personal email')).toBeInTheDocument();
    expect(screen.getByText('Degree or HND')).toBeInTheDocument();
    expect(screen.getByText('University of Ibadan')).toBeInTheDocument();
    expect(screen.getByText('Fine art')).toBeInTheDocument();
    expect(screen.getByText('December 2020')).toBeInTheDocument();
    // personal email, emergency contact and next of kin
    expect(screen.getAllByText('Not added')).toHaveLength(3);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull();
  });

  it('says "Not added" for each empty one, and for no education', async () => {
    get.mockResolvedValue({
      address: null,
      nextOfKin: [],
      emergencyContact: null,
      dateOfBirth: null,
      maritalStatus: null,
      nationality: null,
      stateOfResidence: null,
      personalEmail: null,
      education: null,
    });
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(await screen.findByText('Date of birth')).toBeInTheDocument();
    expect(screen.getByText('Highest education')).toBeInTheDocument();
    // three older fields, five personal fields and four education fields
    expect(screen.getAllByText('Not added')).toHaveLength(12);
    expect(screen.queryByText('Not added yet')).not.toBeInTheDocument();
  });

  it('hides what an older server does not send, with no error', async () => {
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );
    await screen.findByText(/Chioma Obi/);

    for (const title of [
      'Date of birth',
      'Marital status',
      'Nationality',
      'State of residence',
      'Personal email',
      'Highest education',
      'School',
      'Course',
      'Finished',
    ]) {
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // only the home address, which this older server sends empty
    expect(screen.getAllByText('Not added')).toHaveLength(1);
  });

  it('gives the personal email two columns on a computer (review fix)', async () => {
    get.mockResolvedValue({
      address: null,
      nextOfKin: [],
      emergencyContact: null,
      personalEmail: 'ada.obi.personal@example.com',
      nationality: 'Nigerian',
    });
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );
    const email = await screen.findByText('ada.obi.personal@example.com');

    expect(
      email.closest('.employee-details-section__single-details'),
    ).toHaveClass('employee-details-section__single-details--wide');
    expect(
      screen
        .getByText('Nigerian')
        .closest('.employee-details-section__single-details'),
    ).not.toHaveClass('employee-details-section__single-details--wide');
  });
});
