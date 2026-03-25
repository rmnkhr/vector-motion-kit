#!/usr/bin/env node
// @ts-nocheck
/**
 * avd-to-shapeshifter  —  CLI converter
 *
 * Usage:
 *   npx ts-node convert.ts input.xml [output.shapeshifter]
 *   npx ts-node convert.ts input.shapeshifter [output2.shapeshifter]   # round-trip test
 *
 * If no output path is given, prints to stdout.
 */

import fs from 'fs';
import path from 'path';
import { parseAvdXml } from '../parser/avdParser';
import { parseShapeShifterJson } from '../parser/shapeshifterParser';
import { avdToShapeShifterJson } from './avdToShapeshifter';

const [,, inputPath, outputPath] = process.argv;

if (!inputPath) {
    console.error('Usage: ts-node convert.ts <input.xml|input.shapeshifter> [output.shapeshifter]');
    process.exit(1);
}

const inputContent = fs.readFileSync(inputPath, 'utf8');
const ext = path.extname(inputPath).toLowerCase();

let result: string = '';
try {
    if (ext === '.shapeshifter' || ext === '.json') {
        // round-trip: shapeshifter → model → shapeshifter
        const avd = parseShapeShifterJson(inputContent);
        result = avdToShapeShifterJson(avd);
    } else {
        // AVD XML → shapeshifter
        const avd = parseAvdXml(inputContent);
        result = avdToShapeShifterJson(avd);
    }
} catch (e) {
    console.error('Conversion failed:', (e as Error).message);
    process.exit(1);
}

if (outputPath) {
    fs.writeFileSync(outputPath, result, 'utf8');
    console.log(`✓ Written to ${outputPath}`);
} else {
    process.stdout.write(result + '\n');
}
