import type { ComponentChildren } from 'preact';
import type { Inline, RichText as RichTextValue } from '../model/types';

function renderInline(item: Inline, key: number): ComponentChildren {
  switch (item.type) {
    case 'keyword':
      return <span key={key} class="keyword">{item.label}</span>;
    case 'test':
      return <span key={key} class="test-tag">Test {item.stat} ND {item.nd}</span>;
    case 'text': {
      let node: ComponentChildren = item.text;
      if (item.marks?.includes('italic')) node = <i>{node}</i>;
      if (item.marks?.includes('bold')) node = <b>{node}</b>;
      return <span key={key}>{node}</span>;
    }
  }
}

/** Rich text with its inline components. */
export function RichText({ value }: { value: RichTextValue }) {
  return <>{value.map(renderInline)}</>;
}
