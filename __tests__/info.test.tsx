import { render, screen } from '@testing-library/react-native';

import { TAB_TITLES } from '@/lib/screenTitles';

import InfoScreen from '../app/(tabs)/info';

describe('InfoScreen', () => {
  it('renders the title and its sections', async () => {
    await render(<InfoScreen />);

    expect(screen.getByRole('header', { name: TAB_TITLES.info })).toBeOnTheScreen();
    // Title plus the recommendation and privacy sections.
    expect(screen.getAllByRole('header').length).toBeGreaterThanOrEqual(3);
  });
});
