import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../app/index';

describe('HomeScreen', () => {
  it('renders title', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Tanz-App')).toBeOnTheScreen();
  });
});
