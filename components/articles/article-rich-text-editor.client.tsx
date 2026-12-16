'use client';

import {
    cloneElement,
    type FormEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { EditorView } from '@codemirror/view';
import * as Dialog from '@radix-ui/react-dialog';
import { useDirection } from '@radix-ui/react-direction';
import { CornerDownLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    BlockTypeSelect,
    BoldItalicUnderlineToggles,
    ChangeCodeMirrorLanguage,
    CodeMirrorEditor,
    CodeToggle,
    type CodeBlockEditorProps,
    ConditionalContents,
    CreateLink,
    DiffSourceToggleWrapper,
    type IconKey,
    InsertCodeBlock,
    InsertImage,
    InsertTable,
    InsertThematicBreak,
    ListsToggle,
    MDXEditor,
    type MDXEditorMethods,
    Separator,
    StrikeThroughSupSubToggles,
    UndoRedo,
    addComposerChild$,
    codeBlockPlugin,
    codeMirrorPlugin,
    closeImageDialog$,
    createRootEditorSubscription$,
    defaultSvgIcons,
    diffSourcePlugin,
    editorRootElementRef$,
    headingsPlugin,
    imagePlugin,
    imageDialogState$,
    imageUploadHandler$,
    // The editor's own copy of Lexical: a second copy would fail its checks of node classes,
    // and the site's version would drift from the one MDXEditor was built with.
    lexical,
    linkDialogPlugin,
    linkDialogState$,
    linkPlugin,
    listsPlugin,
    markdownShortcutPlugin,
    quotePlugin,
    readOnly$,
    realmPlugin,
    rootEditor$,
    saveImage$,
    tablePlugin,
    thematicBreakPlugin,
    toolbarPlugin,
    useCellValues,
    useCodeBlockEditorContext,
    usePublisher,
} from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';

import { cellToolsPlugin } from '@/components/articles/article-cell-tools';
import { takeClickToTheCode } from '@/components/articles/article-code-clicks';
import { codeLanguage } from '@/components/articles/article-code-language';
import { codeShortcutPlugin } from '@/components/articles/article-code-shortcut';
import { articleCodeTheme } from '@/components/articles/article-code-theme';
import { codeTexts, editorTranslation } from '@/components/articles/article-editor-texts';
import { articleLineDirections } from '@/components/articles/article-line-directions';
import { OwnDirection } from '@/components/own-direction';

export type ArticleRichTextEditorProps = {
    markdown: string;
    onChange: (markdown: string) => void;
    imageUploadHandler: (file: File) => Promise<string>;
    /** Hide image insertion for Markdown surfaces whose media lifecycle is managed separately. */
    allowImages?: boolean;
    disabled?: boolean;
    labelId: string;
    placeholder: string;
    onError?: (message: string) => void;
};

/** Initial serializer normalization must never mark a restored or saved draft as changed. */
export function shouldApplyMdxEditorChange(initialMarkdownNormalize: boolean): boolean {
    return !initialMarkdownNormalize;
}

/**
 * MDXEditor's nested CodeMirror consumes normal Tab/Enter input. Keep its editing
 * behavior, but provide an explicit and keyboard-accessible route back to prose.
 */
export function ArticleCodeMirrorEditor(props: CodeBlockEditorProps) {
    const t = useTranslations('richTextEditor');
    const [readOnly] = useCellValues(readOnly$);
    const { lexicalNode, parentEditor } = useCodeBlockEditorContext();

    const continueAfterBlock = useCallback(() => {
        if (readOnly) return;

        const activeElement = document.activeElement;
        if (activeElement instanceof HTMLElement && activeElement.closest('.article-code-block')) {
            activeElement.blur();
        }

        parentEditor.update(() => {
            const codeBlock = lexicalNode.getLatest();
            const nextSibling = codeBlock.getNextSibling();

            if (lexical.$isParagraphNode(nextSibling)) {
                nextSibling.selectStart();
                return;
            }

            const paragraph = lexical.$createParagraphNode();
            codeBlock.insertAfter(paragraph);
            paragraph.selectStart();
        });

        window.setTimeout(() => parentEditor.focus(), 0);
    }, [lexicalNode, parentEditor, readOnly]);

    const handleKeyDownCapture = useCallback(
        (event: ReactKeyboardEvent<HTMLDivElement>) => {
            const target = event.target;
            const isInsideCodeEditor =
                target instanceof Element && Boolean(target.closest('.cm-content'));
            if (
                !isInsideCodeEditor ||
                event.key !== 'Enter' ||
                (!event.ctrlKey && !event.metaKey) ||
                readOnly
            )
                return;

            event.preventDefault();
            event.stopPropagation();
            continueAfterBlock();
        },
        [continueAfterBlock, readOnly],
    );

    const handleMouseDown = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
        if (takeClickToTheCode(event.currentTarget, event.nativeEvent)) event.preventDefault();
    }, []);

    return (
        <div
            className="article-code-block"
            data-code-language={props.language}
            onKeyDownCapture={handleKeyDownCapture}
            onMouseDown={handleMouseDown}
        >
            <CodeMirrorEditor {...props} />
            {!readOnly ? (
                <div className="article-code-block__footer">
                    <button
                        type="button"
                        className="article-code-block__continue"
                        title={t('codeblock.continueAfterHint')}
                        aria-keyshortcuts="Control+Enter Meta+Enter"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={continueAfterBlock}
                    >
                        <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
                        <span>{t('codeblock.continueAfter')}</span>
                        <kbd aria-hidden="true">Ctrl/⌘ + Enter</kbd>
                    </button>
                </div>
            ) : null}
        </div>
    );
}

export function UploadOnlyImageDialog() {
    const [dialogState, imageUploadHandler, editorRootElementRef] = useCellValues(
        imageDialogState$,
        imageUploadHandler$,
        editorRootElementRef$,
    );
    const saveImage = usePublisher(saveImage$);
    const closeImageDialog = usePublisher(closeImageDialog$);
    const t = useTranslations('richTextEditor');
    const inputId = useId();
    const altId = useId();
    const titleId = useId();
    const [file, setFile] = useState<File | null>(null);
    const [altText, setAltText] = useState('');
    const [title, setTitle] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setFile(null);
        setAltText(dialogState.type === 'editing' ? (dialogState.initialValues.altText ?? '') : '');
        setTitle(dialogState.type === 'editing' ? (dialogState.initialValues.title ?? '') : '');
        setBusy(false);
        setError(null);
    }, [dialogState]);

    if (dialogState.type === 'inactive') return null;

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (busy) return;
        if (!file && dialogState.type === 'new') {
            setError(t('uploadImage.fileRequired'));
            return;
        }

        setBusy(true);
        setError(null);
        try {
            const src = file
                ? await imageUploadHandler?.(file)
                : dialogState.type === 'editing'
                  ? dialogState.initialValues.src
                  : undefined;
            if (!src) {
                setError(t('uploadImage.fileRequired'));
                return;
            }
            saveImage({ src, altText: altText.trim(), title: title.trim() || undefined });
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('uploadImage.uploadError'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog.Root
            open
            onOpenChange={(open) => {
                if (!open && !busy) closeImageDialog();
            }}
        >
            <Dialog.Portal container={editorRootElementRef?.current ?? undefined}>
                <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/65" />
                <Dialog.Content className="fixed left-1/2 top-1/2 z-[91] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[34rem] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border-2 border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 text-[var(--platform-ink)] shadow-[8px_8px_0_var(--platform-line)] sm:p-6">
                    <Dialog.Title className="text-xl font-bold leading-tight">
                        {t('uploadImage.dialogTitle')}
                    </Dialog.Title>
                    <Dialog.Description className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('uploadImage.description')}
                    </Dialog.Description>

                    <form className="mt-5 space-y-5" onSubmit={(event) => void submit(event)}>
                        <div>
                            <label htmlFor={inputId} className="text-sm font-bold">
                                {t('uploadImage.uploadInstructions')}
                            </label>
                            <input
                                id={inputId}
                                type="file"
                                accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                                required={dialogState.type === 'new'}
                                disabled={busy}
                                onChange={(event) => {
                                    setFile(event.target.files?.item(0) ?? null);
                                    setError(null);
                                }}
                                className="mt-2 block min-h-11 w-full border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-2 text-sm file:me-3 file:min-h-9 file:border-0 file:bg-[var(--platform-violet)] file:px-3 file:font-bold file:text-white"
                            />
                        </div>
                        <div>
                            <label htmlFor={altId} className="text-sm font-bold">
                                {t('uploadImage.alt')}
                            </label>
                            <input
                                id={altId}
                                type="text"
                                value={altText}
                                disabled={busy}
                                onChange={(event) => setAltText(event.target.value)}
                                className="mt-2 min-h-11 w-full border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-3 text-[var(--platform-ink)]"
                            />
                        </div>
                        <div>
                            <label htmlFor={titleId} className="text-sm font-bold">
                                {t('uploadImage.title')}
                            </label>
                            <input
                                id={titleId}
                                type="text"
                                value={title}
                                disabled={busy}
                                onChange={(event) => setTitle(event.target.value)}
                                className="mt-2 min-h-11 w-full border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-3 text-[var(--platform-ink)]"
                            />
                        </div>
                        {error ? (
                            <p
                                className="border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200"
                                role="alert"
                            >
                                <OwnDirection>{error}</OwnDirection>
                            </p>
                        ) : null}
                        <div className="flex flex-col-reverse gap-3 border-t border-[var(--platform-line)] pt-4 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => closeImageDialog()}
                                className="min-h-11 border border-[var(--platform-line-strong)] px-5 text-sm font-bold disabled:opacity-45"
                            >
                                {t('dialogControls.cancel')}
                            </button>
                            <button
                                type="submit"
                                disabled={busy}
                                className="min-h-11 bg-[var(--platform-violet)] px-5 text-sm font-bold text-white disabled:opacity-45 dark:text-[var(--platform-on-accent)]"
                            >
                                {busy ? t('uploadImage.uploading') : t('uploadImage.add')}
                            </button>
                        </div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function RichTextToolbar({ allowImages = true }: { allowImages?: boolean }) {
    return (
        <DiffSourceToggleWrapper options={['rich-text', 'source']}>
            <ConditionalContents
                options={[
                    {
                        when: (editor) => editor?.editorType === 'codeblock',
                        contents: () => <ChangeCodeMirrorLanguage />,
                    },
                    {
                        fallback: () => (
                            <>
                                <UndoRedo />
                                <Separator />
                                <BlockTypeSelect />
                                <BoldItalicUnderlineToggles />
                                <StrikeThroughSupSubToggles options={['Strikethrough']} />
                                <CodeToggle />
                                <Separator />
                                <ListsToggle />
                                <CreateLink />
                                {allowImages ? <InsertImage /> : null}
                                <InsertTable />
                                <InsertCodeBlock />
                                <InsertThematicBreak />
                            </>
                        ),
                    },
                ]}
            />
        </DiffSourceToggleWrapper>
    );
}

/**
 * Names the editable area after the field's label and says it takes several lines. MDXEditor has
 * no prop for either, and in version 4.6 the area appears only once its editor is ready, after
 * the effects of the component around it: Lexical calls a root listener with each area it is
 * given, whenever that is.
 */
const labelledEditablePlugin = realmPlugin<{ labelId: string }>({
    init(realm, params) {
        realm.pub(createRootEditorSubscription$, (editor) =>
            editor.registerRootListener((root) => {
                if (root && params) labelEditable(root, params.labelId);
            }),
        );
    },
    update(realm, params) {
        const root = realm.getValue(rootEditor$)?.getRootElement();
        if (root && params) labelEditable(root, params.labelId);
    },
});

function labelEditable(root: HTMLElement, labelId: string) {
    root.setAttribute('aria-labelledby', labelId);
    root.setAttribute('aria-multiline', 'true');
}

/**
 * MDXEditor leaves two things of its link window without a name: the address field, whose label
 * points to an id the field does not have, and the window itself.
 */
function LinkWindowNames() {
    const [link, windows] = useCellValues(linkDialogState$, editorRootElementRef$);
    const t = useTranslations('richTextEditor');

    useEffect(() => {
        if (link.type !== 'edit') return;
        const address = windows?.current?.querySelector<HTMLInputElement>('input[name="url"]');
        if (!address) return;
        address.id = 'link-url';
        address
            .closest('[role="dialog"]')
            ?.setAttribute(
                'aria-label',
                link.initialUrl ? t('linkPreview.edit') : t('toolbar.link'),
            );
    }, [link, t, windows]);

    return null;
}

const linkWindowNamesPlugin = realmPlugin({
    init(realm) {
        realm.pub(addComposerChild$, LinkWindowNames);
    },
});

/** A table's two buttons at its edges hold only a drawing, so its name is theirs. */
const TABLE_BUTTONS: Partial<Record<IconKey, string>> = {
    add_column: 'table.addColumn',
    add_row: 'table.addRow',
};

export function ArticleRichTextEditorClient({
    markdown,
    onChange,
    imageUploadHandler,
    allowImages = true,
    disabled = false,
    labelId,
    placeholder,
    onError,
}: ArticleRichTextEditorProps) {
    const editorRef = useRef<MDXEditorMethods>(null);
    const markdownRef = useRef(markdown);
    const uploadHandlerRef = useRef(imageUploadHandler);
    const [sourceFallback, setSourceFallback] = useState(false);
    const t = useTranslations('richTextEditor');
    const page = useDirection();

    useEffect(() => {
        uploadHandlerRef.current = imageUploadHandler;
    }, [imageUploadHandler]);

    const stableUploadHandler = useCallback((file: File) => uploadHandlerRef.current(file), []);
    const translation = useMemo(() => editorTranslation(t, page), [t, page]);
    const iconComponentFor = useCallback(
        (name: IconKey) => {
            const icon = defaultSvgIcons[name];
            const text = TABLE_BUTTONS[name];
            if (!text) return icon;
            return cloneElement(
                icon,
                { role: 'img' },
                <title>{t(text)}</title>,
                icon.props.children,
            );
        },
        [t],
    );

    // Once for each editor: given new ones, the library would build its code editors anew.
    const [codeBlockExtensions] = useState(() => [
        ...articleCodeTheme,
        codeTexts(t),
        EditorView.contentAttributes.of({ 'aria-label': t('code.area') }),
        codeLanguage,
    ]);
    const [markdownViewExtensions] = useState(() => [
        ...articleCodeTheme,
        codeTexts(t),
        EditorView.contentAttributes.of({ 'aria-labelledby': labelId }),
        page === 'rtl' ? articleLineDirections : [],
    ]);

    const plugins = useMemo(
        () => [
            headingsPlugin(),
            listsPlugin(),
            quotePlugin(),
            thematicBreakPlugin(),
            linkPlugin(),
            linkDialogPlugin(),
            linkWindowNamesPlugin(),
            tablePlugin(),
            cellToolsPlugin(),
            imagePlugin({
                imageUploadHandler: stableUploadHandler,
                ImageDialog: UploadOnlyImageDialog,
                disableImageResize: false,
                allowSetImageDimensions: false,
            }),
            codeBlockPlugin({
                defaultCodeBlockLanguage: 'python',
                codeBlockEditorDescriptors: [
                    {
                        priority: 100,
                        match: () => true,
                        Editor: ArticleCodeMirrorEditor,
                    },
                ],
            }),
            codeMirrorPlugin({
                codeBlockLanguages: {
                    '': 'Text',
                    text: 'Text',
                    python: 'Python',
                    javascript: 'JavaScript',
                    typescript: 'TypeScript',
                    json: 'JSON',
                    bash: 'Bash',
                    shell: 'Shell',
                    sql: 'SQL',
                    java: 'Java',
                    cpp: 'C++',
                    c: 'C',
                },
                codeMirrorExtensions: codeBlockExtensions,
                // The code editor comes at once, and its language when its file is here (`codeLanguage`).
                autoLoadLanguageSupport: false,
            }),
            diffSourcePlugin({
                viewMode: sourceFallback ? 'source' : 'rich-text',
                codeMirrorExtensions: markdownViewExtensions,
                readOnlyDiff: disabled,
            }),
            markdownShortcutPlugin(),
            codeShortcutPlugin(),
            toolbarPlugin({
                toolbarContents: () => <RichTextToolbar allowImages={allowImages} />,
            }),
            labelledEditablePlugin({ labelId }),
        ],
        [
            allowImages,
            codeBlockExtensions,
            disabled,
            labelId,
            markdownViewExtensions,
            sourceFallback,
            stableUploadHandler,
        ],
    );

    useEffect(() => {
        if (markdown === markdownRef.current) return;
        markdownRef.current = markdown;
        if (editorRef.current?.getMarkdown() !== markdown) editorRef.current?.setMarkdown(markdown);
    }, [markdown]);

    return (
        <div className="article-rich-editor" data-disabled={disabled || undefined}>
            <MDXEditor
                key={sourceFallback ? 'source-fallback' : 'rich-editor'}
                ref={editorRef}
                markdown={markdown}
                trim={false}
                readOnly={disabled}
                spellCheck
                placeholder={placeholder}
                translation={translation}
                iconComponentFor={iconComponentFor}
                plugins={plugins}
                className="article-rich-editor__root platform-overlay-surface"
                contentEditableClassName="article-rich-editor__content"
                onChange={(nextMarkdown, initialMarkdownNormalize) => {
                    markdownRef.current = nextMarkdown;
                    if (shouldApplyMdxEditorChange(initialMarkdownNormalize))
                        onChange(nextMarkdown);
                }}
                onError={({ error }) => {
                    setSourceFallback(true);
                    onError?.(error);
                }}
            />
        </div>
    );
}
