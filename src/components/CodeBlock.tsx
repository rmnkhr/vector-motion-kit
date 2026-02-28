import { useState, useCallback } from 'react';

interface CodeBlockProps {
    code: string;
    language?: string;
}

const kotlinKeywords = new Set([
    'val', 'var', 'fun', 'class', 'interface', 'object', 'companion', 'data',
    'sealed', 'abstract', 'open', 'override', 'private', 'public', 'internal',
    'protected', 'lateinit', 'suspend', 'inline', 'noinline', 'crossinline',
    'reified', 'in', 'out', 'where', 'by', 'init', 'constructor',
    'if', 'else', 'when', 'for', 'while', 'do', 'return', 'break', 'continue',
    'throw', 'try', 'catch', 'finally', 'true', 'false', 'null', 'is', 'as',
    'package', 'import', 'const', 'typealias', 'vararg', 'expect', 'actual',
    'it'
]);

const kotlinFunctions = new Set([
    'remember', 'mutableStateOf', 'mutableState', 'rememberAnimatedVectorPainter',
    'animatedVectorResource'
]);

const kotlinTypes = new Set([
    'Int', 'Long', 'Short', 'Byte', 'Float', 'Double', 'Boolean', 'Char',
    'String', 'Unit', 'Nothing', 'Any', 'List', 'Map', 'Set', 'Array',
    'AnimatedImageVector', 'Icon', 'IconButton', 'Image', 'Row', 'Switch',
    'Alignment', 'MutableState', 'Painter', 'State', 'Composable',
    'ContentScale', 'Modifier'
]);

const kotlinObjects = new Set(['R']);

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function highlightKotlin(code: string): string {
    const tokens: Array<{ type: string; value: string }> = [];
    let remaining = code;

    while (remaining.length > 0) {
        // Check for string literals
        const stringMatch = remaining.match(/^("(?:[^"\\]|\\.)*")/);
        if (stringMatch) {
            tokens.push({ type: 'string', value: stringMatch[1] });
            remaining = remaining.slice(stringMatch[1].length);
            continue;
        }

        // Check for comments
        const commentMatch = remaining.match(/^(\/\/.*$)/m);
        if (commentMatch) {
            tokens.push({ type: 'comment', value: commentMatch[1] });
            remaining = remaining.slice(commentMatch[1].length);
            continue;
        }

        // Check for annotations
        const annotationMatch = remaining.match(/^(@\w+)/);
        if (annotationMatch) {
            tokens.push({ type: 'annotation', value: annotationMatch[1] });
            remaining = remaining.slice(annotationMatch[1].length);
            continue;
        }

        // Check for identifiers, keywords, types, etc.
        const wordMatch = remaining.match(/^([a-zA-Z_][a-zA-Z0-9_]*)/);
        if (wordMatch) {
            const word = wordMatch[1];
            let type = 'text';
            if (kotlinKeywords.has(word)) type = 'keyword';
            else if (kotlinTypes.has(word)) type = 'type';
            else if (kotlinFunctions.has(word)) type = 'function';
            else if (kotlinObjects.has(word)) type = 'object';
            tokens.push({ type, value: word });
            remaining = remaining.slice(word.length);
            continue;
        }

        // Check for numbers
        const numberMatch = remaining.match(/^(\d+(?:\.\d+)?)/);
        if (numberMatch) {
            tokens.push({ type: 'number', value: numberMatch[1] });
            remaining = remaining.slice(numberMatch[1].length);
            continue;
        }

        // Check for function calls (word followed by parenthesis)
        const funcCallMatch = remaining.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(\()/);
        if (funcCallMatch && !kotlinKeywords.has(funcCallMatch[1])) {
            tokens.push({ type: 'function', value: funcCallMatch[1] });
            tokens.push({ type: 'text', value: funcCallMatch[2] });
            remaining = remaining.slice(funcCallMatch[0].length);
            continue;
        }

        // Single character
        tokens.push({ type: 'text', value: remaining[0] });
        remaining = remaining.slice(1);
    }

    // Build HTML
    let html = '';
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.type === 'text') {
            html += escapeHtml(token.value);
        } else {
            html += `<span class="token ${token.type}">${escapeHtml(token.value)}</span>`;
        }
    }

    return html;
}

export default function CodeBlock({ code, language = 'kotlin' }: CodeBlockProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    }, [code]);

    const highlightedCode = language === 'kotlin' 
        ? highlightKotlin(code) 
        : escapeHtml(code);

    return (
        <div className="code-block">
            <div className="code-block-header">
                <span className="code-language">{language}</span>
                <button className="copy-btn" onClick={handleCopy}>
                    <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                        {copied ? 'check' : 'content_copy'}
                    </span>
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
            </div>
            <pre className="code-pre">
                <code dangerouslySetInnerHTML={{ __html: highlightedCode }} />
            </pre>
        </div>
    );
}
