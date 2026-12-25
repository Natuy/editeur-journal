import { beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { getState, setState } from '../src/editor/store';
import { stacksPages } from '../src/layout/spread';
import { createPack } from '../src/model/pack';

describe('compact layout: the pane follows what the author opens', () => {
  beforeEach(() => actions.loadPack(createPack(), new Map()));

  it('shows the faces for a pack, a view or a generated page', () => {
    expect(getState().pane).toBe('faces');
    actions.showPane('tree');
    actions.showView({ sheetId: getState().history.present.folder.id, view: 0 });
    expect(getState().pane).toBe('faces');
    actions.showPane('tree');
    actions.showPage('checks');
    expect(getState().pane).toBe('faces');
  });

  it('shows the parameters for the pack sheet and the pack data', () => {
    actions.showPack();
    expect(getState().pane).toBe('panel');
    actions.showPane('tree');
    actions.showData();
    expect(getState().pane).toBe('panel');
  });

  it('closes the palette, which covers the faces, when the pane changes', () => {
    setState({ paletteOpen: true });
    actions.showPane('panel');
    expect(getState().paletteOpen).toBe(false);
  });
});

describe('pages of a spread', () => {
  it('go one under the other on a narrow screen only', () => {
    expect(stacksPages(370, 2)).toBe(true);
    expect(stacksPages(370, 1)).toBe(false);
    expect(stacksPages(820, 2)).toBe(false);
    expect(stacksPages(0, 2)).toBe(false);
  });
});
