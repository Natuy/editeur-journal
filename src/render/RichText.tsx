import type { ComponentChildren } from 'preact';
import { resolveInline } from '../model/richtext';
import type { Inline, RichText as RichTextValue } from '../model/types';
import { useRender } from './context';

/** Rich text with its inline components. */
export function RichText({ value }: { value: RichTextValue }) {
  const ctx = useRender();
  return (
    <>
      {value.map((item: Inline, key): ComponentChildren => {
        if (item.type !== 'text') {
          const { cls, text } = resolveInline(item, ctx);
          return (
            <span key={key} class={cls}>
              {text}
            </span>
          );
        }
        let node: ComponentChildren = item.text;
        if (item.marks?.includes('italic')) node = <i>{node}</i>;
        if (item.marks?.includes('bold')) node = <b>{node}</b>;
        return <span key={key}>{node}</span>;
      })}
    </>
  );
}
