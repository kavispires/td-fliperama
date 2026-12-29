import { render } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { stepSelect } from './useGamepadMenu';

function Picker() {
  const [value, setValue] = useState('b');
  return (
    <select aria-label="pick" value={value} onChange={(event) => setValue(event.target.value)}>
      <option value="a">A</option>
      <option value="b">B</option>
      <option value="c">C</option>
      <option value="d" disabled>
        D
      </option>
    </select>
  );
}

describe('stepSelect', () => {
  it('moves a React-controlled select and the new value sticks', () => {
    const { getByLabelText, rerender } = render(<Picker />);
    const select = getByLabelText('pick') as HTMLSelectElement;
    expect(stepSelect(select, 1)).toBe(true);
    rerender(<Picker />);
    expect(select.value).toBe('c');
    expect(stepSelect(select, 1)).toBe(false);
    expect(select.value).toBe('c');
    stepSelect(select, -1);
    stepSelect(select, -1);
    rerender(<Picker />);
    expect(select.value).toBe('a');
    expect(stepSelect(select, -1)).toBe(false);
  });
});
