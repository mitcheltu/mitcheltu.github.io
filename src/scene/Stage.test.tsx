import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

const canvasMock = vi.fn(
  ({ children, fallback }: { children?: React.ReactNode; fallback?: React.ReactNode }) => (
    <div data-testid="canvas-mock">{fallback ?? children}</div>
  ),
);

vi.mock('@react-three/fiber', () => ({
  Canvas: (props: { children?: React.ReactNode; fallback?: React.ReactNode }) =>
    canvasMock(props),
}));

vi.mock('./Scene', () => ({ Scene: () => <div data-testid="scene" /> }));

import { Stage, __resetWebGLProbe } from './Stage';

/** jsdom has no WebGL, so the context probe has to be faked either way. The
 *  probe result is cached in the module, so it has to be cleared too. */
function stubWebGL(available: boolean) {
  __resetWebGLProbe();
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: vi.fn(() => (available ? ({} as WebGLRenderingContext) : null)),
  });
}

describe('Stage', () => {
  beforeEach(() => {
    canvasMock.mockClear();
  });

  it('renders the canvas when WebGL is available', async () => {
    stubWebGL(true);
    render(<Stage />);

    await waitFor(() => {
      expect(canvasMock).toHaveBeenCalled();
    });
    expect(screen.queryByText(/3d scene unavailable/i)).not.toBeInTheDocument();
  });

  it('shows a fallback instead of a blank screen when WebGL is missing', async () => {
    stubWebGL(false);
    render(<Stage />);

    expect(await screen.findByLabelText(/3D scene unavailable/i)).toBeInTheDocument();
    expect(canvasMock).not.toHaveBeenCalled();
  });
});
