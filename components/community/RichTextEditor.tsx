'use client';

import { useEffect, useState } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

interface Props {
  value: string;
  onChange: (html: string, textLength: number) => void;
  placeholder?: string;
  /** Ctrl / Cmd + Enter */
  onSubmitShortcut?: () => void;
  minHeight?: number;
  autoFocus?: boolean;
}

/**
 * Trình soạn thảo TinyMCE (tự host ở /public/tinymce, giấy phép GPL — không cần API key).
 * Chỉ cho phép các thẻ mà server giữ lại (lib/community/html.ts); không dán ảnh vào thân bài
 * (ảnh thêm qua lưới ảnh của bài viết, giống Facebook).
 */
export function RichTextEditor({ value, onChange, placeholder, onSubmitShortcut, minHeight = 160, autoFocus }: Props) {
  const t = useTranslations('community');
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);

  // Site bật chế độ tối bằng class `.dark` trên <html>; theo dõi để đổi skin trình soạn thảo
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setDark(root.classList.contains('dark'));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative rounded-xl border border-slate-200 dark:border-stone-700 [&_.tox-tinymce]:rounded-xl! [&_.tox-tinymce]:border-0!">
      {!ready && (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500" style={{ minHeight }}>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t('editor_loading')}
        </div>
      )}
      <Editor
        key={dark ? 'dark' : 'light'}
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        licenseKey="gpl"
        value={value}
        onInit={(_evt, editor) => {
          setReady(true);
          if (autoFocus) editor.focus();
        }}
        onEditorChange={(html, editor) => onChange(html, editor.getContent({ format: 'text' }).trim().length)}
        init={{
          base_url: '/tinymce',
          suffix: '.min',
          skin: dark ? 'oxide-dark' : 'oxide',
          content_css: dark ? 'dark' : 'default',
          menubar: false,
          statusbar: false,
          branding: false,
          promotion: false,
          placeholder,
          plugins: ['lists', 'link', 'autolink', 'emoticons', 'autoresize'],
          toolbar: 'blocks | bold italic underline strikethrough | bullist numlist blockquote | link emoticons | removeformat',
          toolbar_mode: 'wrap',
          block_formats: `${t('editor_paragraph')}=p; ${t('editor_heading')}=h2; ${t('editor_subheading')}=h3`,
          min_height: minHeight,
          max_height: 520,
          autoresize_bottom_margin: 12,
          // Khớp danh sách thẻ server giữ lại
          valid_elements: 'p,br,h2,h3,strong/b,em/i,u,s,blockquote,ul,ol,li,a[href|target|rel],hr,code,pre',
          invalid_elements: 'img,video,audio,iframe,script,style,table,form,input',
          paste_data_images: false,
          paste_block_drop: true,
          link_default_target: '_blank',
          link_assume_external_targets: 'https',
          link_title: false,
          link_target_list: false,
          convert_urls: false,
          entity_encoding: 'raw',
          content_style:
            'body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:15px;line-height:1.6;margin:10px 12px}h2{font-size:1.3em;margin:.6em 0 .3em}h3{font-size:1.12em;margin:.6em 0 .3em}p{margin:0 0 .5em}blockquote{border-left:3px solid #f97316;margin:.5em 0;padding-left:12px;color:#57534e}a{color:#c2410c}',
          setup: (editor) => {
            editor.addShortcut('meta+enter', 'submit', () => onSubmitShortcut?.());
          },
        }}
      />
    </div>
  );
}
