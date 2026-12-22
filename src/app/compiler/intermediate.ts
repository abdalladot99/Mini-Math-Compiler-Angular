import type { ASTNode } from './types';

export type TacOperator = '+' | '-' | '*' | '/' | '^' | 'NEG' | 'POS';

export interface TacInstruction {
  id: number;
  kind: 'copy' | 'binary' | 'unary';
  result: string;
  arg1: string;
  arg2?: string;
  operator?: TacOperator;
  sourceLine: number;
  sourceName: string;
}

export interface OptimizationChange {
  technique: 'Constant folding' | 'Dead-code elimination';
  before: string;
  after: string;
  explanation: string;
}

export interface OptimizationOptions {
  constantFolding: boolean;
  deadCodeElimination: boolean;
}

export interface TacGenerationResult {
  instructions: TacInstruction[];
  outputVariables: string[];
}

export interface OptimizationResult {
  instructions: TacInstruction[];
  changes: OptimizationChange[];
}

export function generateTac(ast: ASTNode[]): TacGenerationResult {
  const instructions: TacInstruction[] = [];
  let temporary = 0;
  let expressionResult = 0;

  const nextTemporary = (): string => `t${++temporary}`;
  const formatNumber = (value: number): string => Number.isInteger(value)
    ? String(value)
    : String(Number(value.toPrecision(12)));

  const emitExpression = (node: ASTNode, sourceName: string): string => {
    switch (node.kind) {
      case 'Literal':
        return formatNumber(node.value);
      case 'Variable':
        return node.name;
      case 'UnaryExpr': {
        const operand = emitExpression(node.operand, sourceName);
        const result = nextTemporary();
        instructions.push({
          id: instructions.length + 1,
          kind: 'unary',
          result,
          arg1: operand,
          operator: node.operator === '-' ? 'NEG' : 'POS',
          sourceLine: node.position.line,
          sourceName,
        });
        return result;
      }
      case 'BinaryExpr': {
        const left = emitExpression(node.left, sourceName);
        const right = emitExpression(node.right, sourceName);
        const result = nextTemporary();
        instructions.push({
          id: instructions.length + 1,
          kind: 'binary',
          result,
          arg1: left,
          arg2: right,
          operator: node.operator,
          sourceLine: node.position.line,
          sourceName,
        });
        return result;
      }
      case 'Assignment':
        return emitExpression(node.value, node.name);
    }
  };

  for (const node of ast) {
    if (node.kind === 'Assignment') {
      const value = emitExpression(node.value, node.name);
      instructions.push({
        id: instructions.length + 1,
        kind: 'copy',
        result: node.name,
        arg1: value,
        sourceLine: node.position.line,
        sourceName: node.name,
      });
    } else {
      const value = emitExpression(node, `_result${++expressionResult}`);
      const name = `_result${expressionResult}`;
      instructions.push({
        id: instructions.length + 1,
        kind: 'copy',
        result: name,
        arg1: value,
        sourceLine: node.position.line,
        sourceName: name,
      });
    }
  }

  return {
    instructions: reindex(instructions),
    outputVariables: findOutputVariables(ast),
  };
}

export function optimizeTac(
  source: TacInstruction[],
  outputVariables: string[],
  options: OptimizationOptions,
): OptimizationResult {
  let current = source.map((instruction) => ({ ...instruction }));
  const changes: OptimizationChange[] = [];

  if (options.constantFolding) {
    const folded: TacInstruction[] = [];
    for (const instruction of current) {
      const next = { ...instruction };
      if (next.kind === 'binary' && next.arg2 !== undefined && isNumber(next.arg1) && isNumber(next.arg2)) {
        const value = calculate(next.operator as '+' | '-' | '*' | '/' | '^', Number(next.arg1), Number(next.arg2));
        if (value !== undefined && Number.isFinite(value)) {
          const before = formatTacInstruction(next);
          next.kind = 'copy';
          next.arg1 = formatNumber(value);
          delete next.arg2;
          delete next.operator;
          folded.push(next);
          changes.push({
            technique: 'Constant folding',
            before,
            after: formatTacInstruction(next),
            explanation: 'The operation uses two constant numbers, so the compiler calculates it during compilation.',
          });
          continue;
        }
      }
      if (next.kind === 'unary' && isNumber(next.arg1)) {
        const value = next.operator === 'NEG' ? -Number(next.arg1) : Number(next.arg1);
        const before = formatTacInstruction(next);
        next.kind = 'copy';
        next.arg1 = formatNumber(value);
        delete next.operator;
        folded.push(next);
        changes.push({
          technique: 'Constant folding',
          before,
          after: formatTacInstruction(next),
          explanation: 'The sign operation is applied to the constant before the program runs.',
        });
        continue;
      }
      folded.push(next);
    }
    current = folded;
  }

  if (options.deadCodeElimination) {
    const live = new Set(outputVariables);
    const kept: TacInstruction[] = [];
    for (let index = current.length - 1; index >= 0; index--) {
      const instruction = current[index];
      const isNeeded = live.has(instruction.result) || outputVariables.includes(instruction.result);
      if (!isNeeded) {
        changes.push({
          technique: 'Dead-code elimination',
          before: formatTacInstruction(instruction),
          after: 'Removed',
          explanation: `The value '${instruction.result}' is never used to produce the program output.`,
        });
        continue;
      }
      kept.push(instruction);
      live.delete(instruction.result);
      for (const source of getSources(instruction)) {
        if (isIdentifier(source)) live.add(source);
      }
    }
    current = kept.reverse();
  }

  return { instructions: reindex(current), changes };
}

export function formatTacInstruction(instruction: TacInstruction): string {
  if (instruction.kind === 'copy') return `${instruction.result} = ${instruction.arg1}`;
  if (instruction.kind === 'unary') {
    const operator = instruction.operator === 'NEG' ? '-' : '+';
    return `${instruction.result} = ${operator}${instruction.arg1}`;
  }
  return `${instruction.result} = ${instruction.arg1} ${instruction.operator} ${instruction.arg2}`;
}

function findOutputVariables(ast: ASTNode[]): string[] {
  const assigned: string[] = [];
  const used = new Set<string>();

  const visitExpression = (node: ASTNode): void => {
    switch (node.kind) {
      case 'Variable': used.add(node.name); break;
      case 'BinaryExpr': visitExpression(node.left); visitExpression(node.right); break;
      case 'UnaryExpr': visitExpression(node.operand); break;
      case 'Assignment': visitExpression(node.value); break;
      case 'Literal': break;
    }
  };

  for (const node of ast) {
    if (node.kind === 'Assignment') {
      assigned.push(node.name);
      visitExpression(node.value);
    } else {
      visitExpression(node);
    }
  }

  const namedOutputs = assigned.filter((name) => /^(result|output|answer|total)$/i.test(name));
  if (namedOutputs.length) return [...new Set(namedOutputs)];
  const finalVariable = [...assigned].reverse().find((name) => !used.has(name));
  return finalVariable ? [finalVariable] : (assigned.length ? [assigned[assigned.length - 1]] : ['_result1']);
}

function getSources(instruction: TacInstruction): string[] {
  return instruction.kind === 'binary'
    ? [instruction.arg1, instruction.arg2 ?? '']
    : [instruction.arg1];
}

function isIdentifier(value: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(value);
}

function isNumber(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Number(value));
}

function calculate(operator: '+' | '-' | '*' | '/' | '^', left: number, right: number): number | undefined {
  switch (operator) {
    case '+': return left + right;
    case '-': return left - right;
    case '*': return left * right;
    case '/': return right === 0 ? undefined : left / right;
    case '^': return left ** right;
  }
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(12)));
}

function reindex(instructions: TacInstruction[]): TacInstruction[] {
  return instructions.map((instruction, index) => ({ ...instruction, id: index + 1 }));
}
