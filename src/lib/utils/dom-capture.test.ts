import { describe, it, expect } from 'vitest';
import { shouldRelaxClonedTextHeight } from './dom-capture';

describe('dom-capture helpers', () => {
  it('relaxes computed pixel height only on leaf text-bearing elements', () => {
    const leafDiv = {
      nodeType: 1,
      tagName: 'DIV',
      childElementCount: 0,
      textContent: 'พระมหานิพิฐ ธมฺมานนฺโท',
    } as unknown as Node;

    const leafSpan = {
      nodeType: 1,
      tagName: 'SPAN',
      childElementCount: 0,
      textContent: 'กลุ่ม 1',
    } as unknown as Node;

    const containerDiv = {
      nodeType: 1,
      tagName: 'DIV',
      childElementCount: 2,
      textContent: 'กลุ่ม 1 B01T11',
    } as unknown as Node;

    const emptySpacer = {
      nodeType: 1,
      tagName: 'DIV',
      childElementCount: 0,
      textContent: '   ',
    } as unknown as Node;

    const imgEl = {
      nodeType: 1,
      tagName: 'IMG',
      childElementCount: 0,
      textContent: '',
    } as unknown as Node;

    const textNode = {
      nodeType: 3,
      textContent: 'พระพิรุณชัย ธมฺมธโร',
    } as unknown as Node;

    expect(shouldRelaxClonedTextHeight(leafDiv)).toBe(true);
    expect(shouldRelaxClonedTextHeight(leafSpan)).toBe(true);
    expect(shouldRelaxClonedTextHeight(containerDiv)).toBe(false);
    expect(shouldRelaxClonedTextHeight(emptySpacer)).toBe(false);
    expect(shouldRelaxClonedTextHeight(imgEl)).toBe(false);
    expect(shouldRelaxClonedTextHeight(textNode)).toBe(false);
  });
});
