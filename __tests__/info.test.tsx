import { render, screen } from '@testing-library/react-native';

import InfoScreen from '../app/(tabs)/info';

describe('InfoScreen', () => {
  it('explains the recommendations and the privacy notice', async () => {
    await render(<InfoScreen />);

    expect(screen.getByRole('header', { name: 'Info' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'So entstehen die Empfehlungen' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Datenschutz' })).toBeOnTheScreen();
    expect(screen.getByText(/nicht gespeichert/)).toBeOnTheScreen();
  });
});
