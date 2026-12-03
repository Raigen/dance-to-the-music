import { render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import InfoScreen from '../app/(tabs)/info';

describe('InfoScreen', () => {
  it('renders the title and its sections', async () => {
    await render(<InfoScreen />);

    expect(screen.getByRole('header', { name: 'Info' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'So entstehen die Empfehlungen' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Datenschutz' })).toBeOnTheScreen();
  });

  describe('in English', () => {
    beforeEach(() => i18n.changeLanguage('en'));
    afterEach(() => i18n.changeLanguage('de'));

    it('renders the English texts', async () => {
      await render(<InfoScreen />);

      expect(screen.getByRole('header', { name: 'How recommendations work' })).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Privacy' })).toBeOnTheScreen();
    });
  });
});
