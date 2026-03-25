import React, { useState, useCallback, useEffect } from 'react';
import { parseAvdXml } from '../parser/avdParser';
import { parseShapeShifterJson } from '../parser/shapeshifterParser';
import { exportAvdXml } from '../export/avdExporter';
import { avdToShapeShifterJson } from '../reverse/avdToShapeshifter';
import type { AnimatedVectorDrawable } from '../parser/types';

interface ConvertedOutput {
    id: string;
    name: string;
    blob: Blob;
    sourceFiles: string[]; // name(s) of the input file(s) that produced this output
    avd: AnimatedVectorDrawable;
}

interface ReversePageProps {
    onPreview?: (avd: AnimatedVectorDrawable, name: string) => void;
}

export default function ReversePage({ onPreview }: ReversePageProps = {}) {
    const [isDragging, setIsDragging] = useState(false);
    const [stagedFiles, setStagedFiles] = useState<File[]>([]);
    const [results, setResults] = useState<ConvertedOutput[] | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const addFiles = useCallback((files: FileList | File[]) => {
        const newFiles = Array.from(files).filter(
            f => f.name.toLowerCase().endsWith('.xml') || f.name.toLowerCase().endsWith('.json') || f.name.toLowerCase().endsWith('.shapeshifter')
        );
        if (newFiles.length === 0) {
            setErrorMsg('Please drop valid .xml or .shapeshifter files.');
            return;
        }
        setStagedFiles(prev => {
            const existingNames = new Set(prev.map(f => f.name));
            const uniqueNew = newFiles.filter(f => !existingNames.has(f.name));
            return [...prev, ...uniqueNew];
        });
        setErrorMsg(null);
    }, []);

    const removeFile = useCallback((nameToRemove: string) => {
        setStagedFiles(prev => prev.filter(f => f.name !== nameToRemove));
    }, []);

    useEffect(() => {
        const handleWindowDragOver = (e: DragEvent) => {
            e.preventDefault();
            setIsDragging(true);
        };
        const handleWindowDragLeave = (e: DragEvent) => {
            e.preventDefault();
            if (!e.relatedTarget || (e.relatedTarget as Element).nodeName === 'HTML') {
                setIsDragging(false);
            }
        };
        const handleWindowDrop = (e: DragEvent) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                addFiles(e.dataTransfer.files);
            }
        };

        window.addEventListener('dragover', handleWindowDragOver);
        window.addEventListener('dragleave', handleWindowDragLeave);
        window.addEventListener('drop', handleWindowDrop);

        return () => {
            window.removeEventListener('dragover', handleWindowDragOver);
            window.removeEventListener('dragleave', handleWindowDragLeave);
            window.removeEventListener('drop', handleWindowDrop);
        };
    }, [addFiles]);

    const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            addFiles(e.target.files);
        }
    }, [addFiles]);

    const handleReverse = useCallback(async () => {
        setErrorMsg(null);
        const fileContents: Record<string, string> = {};
        for (const file of stagedFiles) {
            fileContents[file.name] = await file.text();
        }

        const consumedFiles = new Set<string>();
        const outputs: ConvertedOutput[] = [];

        for (const file of stagedFiles) {
            if (consumedFiles.has(file.name)) continue;
            const content = fileContents[file.name].trim();

            try {
                let outputBlob: Blob;
                let exportName: string;
                let sourceFiles: string[];
                let resultAvd: AnimatedVectorDrawable;

                if (content.startsWith('{')) {
                    const avd = parseShapeShifterJson(content);
                    const xmlStr = exportAvdXml(avd, new Map(), { sizeDp: 24, tintColor: '#000000' });
                    outputBlob = new Blob([xmlStr], { type: 'text/xml' });
                    exportName = file.name.replace(/\.[^/.]+$/, '') + '_reversed.xml';
                    sourceFiles = [file.name];
                    resultAvd = avd;
                } else if (content.includes('<animated-vector') || content.includes('<vector')) {
                    const beforeSize = consumedFiles.size;
                    const externalFiles: Record<string, string> = { ...fileContents };
                    delete externalFiles[file.name];

                    const avd = parseAvdXml(content, externalFiles, consumedFiles);
                    const shapeshifterJson = avdToShapeShifterJson(avd);
                    outputBlob = new Blob([shapeshifterJson], { type: 'application/json' });
                    exportName = file.name.replace(/\.[^/.]+$/, '') + '.shapeshifter';

                    // Track all consumed files so we can show the source list
                    const newlyConsumed = [...consumedFiles].slice(beforeSize);
                    sourceFiles = [file.name, ...newlyConsumed];
                    resultAvd = avd;
                } else {
                    // Animation-only <set> or interpolator file — skip
                    continue;
                }

                outputs.push({
                    id: file.name + '-' + Date.now(),
                    name: exportName,
                    blob: outputBlob,
                    sourceFiles,
                    avd: resultAvd,
                });
            } catch (err: any) {
                console.error(`Failed to convert ${file.name}:`, err);
                setErrorMsg(`Failed to convert ${file.name}: ${err.message}`);
            }
        }

        if (outputs.length > 0) {
            setResults(outputs);
        }
    }, [stagedFiles]);

    const downloadOutput = useCallback((output: ConvertedOutput) => {
        const url = URL.createObjectURL(output.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = output.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, []);

    const downloadAll = useCallback(() => {
        if (!results) return;
        results.forEach((output, i) => {
            setTimeout(() => downloadOutput(output), i * 120);
        });
    }, [results, downloadOutput]);

    const resetPage = () => {
        setResults(null);
        setStagedFiles([]);
        setErrorMsg(null);
    };

    // ─── Results View ───────────────────────────────────────────────────────────
    if (results) {
        return (
            <div className="reverse-page">
                <div className="reverse-container">
                    <div className="results-area">
                        <div className="results-header">
                            <div className="results-header-left">
                                <button className="back-btn" onClick={resetPage}>
                                    <span className="material-symbols-rounded">arrow_back</span>
                                </button>
                                <h2>Converted {results.length} file{results.length !== 1 ? 's' : ''}</h2>
                            </div>
                            {results.length > 1 && (
                                <button className="btn-reverse small" onClick={downloadAll}>
                                    <span className="material-symbols-rounded">download</span>
                                    Download all
                                </button>
                            )}
                        </div>

                        <div className="results-list">
                            {results.map(output => (
                                <div key={output.id} className="result-item">
                                    <div className="result-main">
                                        <span className="material-symbols-rounded file-icon result-icon">
                                            {output.name.endsWith('.xml') ? 'code' : 'data_object'}
                                        </span>
                                        <div className="result-info">
                                            <span className="result-name">{output.name}</span>
                                            {output.sourceFiles.length > 1 && (
                                                <div className="result-sources">
                                                    {output.sourceFiles.map(src => (
                                                        <span key={src} className="result-source-tag">{src}</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        {onPreview && (
                                            <button
                                                className="btn-download-single"
                                                onClick={() => onPreview(output.avd, output.name)}
                                                title="Play"
                                            >
                                                <span className="material-symbols-rounded">play_arrow</span>
                                            </button>
                                        )}
                                        <button
                                            className="btn-download-single"
                                            onClick={() => downloadOutput(output)}
                                            title="Download"
                                        >
                                            <span className="material-symbols-rounded">download</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {errorMsg && (
                            <div className="drop-error">
                                <span className="material-symbols-rounded">error</span>
                                {errorMsg}
                            </div>
                        )}

                        <div className="results-footer">
                            <button className="btn-clear" onClick={resetPage}>
                                Convert more files
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ─── Staging View ───────────────────────────────────────────────────────────
    return (
        <div className="reverse-page">
            {isDragging && (
                <div className="full-page-overlay">
                    <div className="overlay-content">
                        <span className="material-symbols-rounded overlay-icon">upload_file</span>
                        <h2>Drop your file here</h2>
                    </div>
                </div>
            )}

            <div className="reverse-container">
                {stagedFiles.length === 0 ? (
                    <div className="drop-zone empty-state">
                        <div className="drop-content">
                            <span className="material-symbols-rounded drop-icon">swap_horiz</span>
                            <h2 className="drop-title">Reverse Converter</h2>
                            <p className="drop-subtitle">Drag and drop AVD (.xml) or ShapeShifter (.shapeshifter) files here</p>
                            <div className="drop-or">or</div>
                            <label className="browse-btn">
                                Browse Files
                                <input type="file" multiple accept=".xml,.shapeshifter,.json" onChange={handleFileInput} style={{ display: 'none' }} />
                            </label>
                            {errorMsg && (
                                <div className="drop-error">
                                    <span className="material-symbols-rounded">error</span>
                                    {errorMsg}
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="staged-area">
                        <div className="staged-header">
                            <h2>Staged Files ({stagedFiles.length})</h2>
                            <label className="browse-btn small">
                                Add more
                                <input type="file" multiple accept=".xml,.shapeshifter,.json" onChange={handleFileInput} style={{ display: 'none' }} />
                            </label>
                        </div>

                        <div className="staged-files-list">
                            {stagedFiles.map(file => (
                                <div key={file.name} className="staged-file-item">
                                    <span className="material-symbols-rounded file-icon">
                                        {file.name.endsWith('.xml') ? 'code' : 'data_object'}
                                    </span>
                                    <span className="file-name">{file.name}</span>
                                    <button className="remove-btn" onClick={() => removeFile(file.name)}>
                                        <span className="material-symbols-rounded">close</span>
                                    </button>
                                </div>
                            ))}
                        </div>

                        {errorMsg && (
                            <div className="drop-error">
                                <span className="material-symbols-rounded">error</span>
                                {errorMsg}
                            </div>
                        )}

                        <div className="staged-actions">
                            <button className="btn-reverse" onClick={handleReverse}>
                                <span className="material-symbols-rounded">swap_horiz</span>
                                Reverse {stagedFiles.length} file{stagedFiles.length !== 1 ? 's' : ''}
                            </button>
                            <button className="btn-clear" onClick={() => setStagedFiles([])}>
                                Clear all
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
