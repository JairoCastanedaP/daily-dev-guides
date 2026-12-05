import { Injectable } from '@angular/core';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import java from 'highlight.js/lib/languages/java';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { Marked, Token, Tokens } from 'marked';
import { markedHighlight } from 'marked-highlight';
import { GuideSegment, WidgetType } from './models';

hljs.registerLanguage('java', java);
hljs.registerLanguage('json', json);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('plaintext', plaintext);

const WIDGET_TYPES: WidgetType[] = ['flow', 'flashcards', 'phrases', 'uml', 'http', 'interview', 'sql'];

@Injectable({ providedIn: 'root' })
export class MarkdownService {
  private readonly marked = new Marked(
    markedHighlight({
      emptyLangClass: 'hljs',
      langPrefix: 'hljs language-',
      highlight(code, lang) {
        const language = hljs.getLanguage(lang) ? lang : 'plaintext';
        return hljs.highlight(code, { language }).value;
      },
    }),
  );

  /**
   * Converts a guide into segments: plain HTML blocks and interactive widgets.
   *
   * A widget is written in Markdown as a fenced block whose language is `widget`:
   *
   *     ```widget
   *     { "type": "flow", "src": "request-flow.json" }
   *     ```
   *
   * Relative image and widget paths are resolved against `basePath`
   * (the topic folder, e.g. `content/java-architecture/layered/`).
   */
  toSegments(markdown: string, basePath: string): GuideSegment[] {
    const tokens = this.marked.lexer(markdown);

    this.marked.walkTokens(tokens, (token) => {
      if (token.type === 'image') {
        const image = token as Tokens.Image;
        image.href = this.resolve(image.href, basePath);
      }
    });

    const segments: GuideSegment[] = [];
    let buffer: Token[] = [];

    const flush = () => {
      if (!buffer.length) return;
      const list = Object.assign(buffer, { links: tokens.links });
      segments.push({ kind: 'html', html: this.marked.parser(list) });
      buffer = [];
    };

    for (const token of tokens) {
      const widget = this.asWidget(token, basePath);
      if (widget) {
        flush();
        segments.push(widget);
      } else {
        buffer.push(token);
      }
    }
    flush();
    return segments;
  }

  highlight(code: string, language = 'java'): string {
    const lang = hljs.getLanguage(language) ? language : 'plaintext';
    return hljs.highlight(code, { language: lang }).value;
  }

  private asWidget(token: Token, basePath: string): GuideSegment | null {
    if (token.type !== 'code' || (token as Tokens.Code).lang !== 'widget') return null;
    try {
      const config = JSON.parse((token as Tokens.Code).text) as { type: WidgetType; src: string };
      if (!WIDGET_TYPES.includes(config.type)) return null;
      return { kind: 'widget', type: config.type, src: this.resolve(config.src, basePath) };
    } catch {
      return null;
    }
  }

  private resolve(path: string, basePath: string): string {
    const isAbsolute = /^([a-z]+:)?\/\//i.test(path) || path.startsWith('/') || path.startsWith('data:');
    return isAbsolute ? path : basePath + path;
  }
}
