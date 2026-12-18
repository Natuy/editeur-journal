/**
 * A text of a component that the author can edit on the face. Outside the
 * editor canvas (printing, measuring, tests) it renders its children only,
 * so the printed markup does not change.
 */
import type { ComponentChildren } from 'preact';
import type { Block } from '../model/types';
import { useRender } from './context';

export function Editable(props: { block: Block; path: string; rich?: boolean; children: ComponentChildren }) {
  const { edit } = useRender();
  if (!edit) return <>{props.children}</>;
  const { active, Editor } = edit;
  if (active?.blockId === props.block.id && active.path === props.path) {
    return <Editor block={props.block} path={props.path} rich={!!props.rich} />;
  }
  return (
    <span data-edit={props.path} data-edit-rich={props.rich ? '' : undefined}>
      {props.children}
    </span>
  );
}
