import { formatTacInstruction, type TacInstruction } from './intermediate';

export type MachineOpcode =
  | 'LOAD' | 'LOADI' | 'STORE'
  | 'ADD' | 'ADDI' | 'SUB' | 'SUBI' | 'MUL' | 'MULI' | 'DIV' | 'DIVI'
  | 'POW' | 'POWI' | 'NEG' | 'PRINT' | 'HALT';

export interface MachineInstruction {
  address: number;
  opcode: MachineOpcode;
  operand?: string;
  description: string;
  sourceLine?: number;
  sourceName?: string;
}

export interface MachineOutput {
  name: string;
  value: number;
}

export interface MachineSnapshot {
  address: number;
  instruction: string;
  accumulator: number;
  memory: Record<string, number>;
  outputs: MachineOutput[];
  halted: boolean;
  error?: string;
}

export interface MachineExecution {
  steps: MachineSnapshot[];
  error?: string;
}

export function generateMachineCode(tac: TacInstruction[], outputVariables: string[]): MachineInstruction[] {
  const code: MachineInstruction[] = [];
  const emit = (
    opcode: MachineOpcode,
    operand: string | undefined,
    description: string,
    sourceLine?: number,
    sourceName?: string,
  ): void => {
    code.push({ address: code.length, opcode, operand, description, sourceLine, sourceName });
  };

  const load = (value: string, sourceLine: number, sourceName: string): void => {
    if (isNumber(value)) emit('LOADI', value, `Put the constant ${value} in the accumulator.`, sourceLine, sourceName);
    else emit('LOAD', value, `Load the value stored in ${value}.`, sourceLine, sourceName);
  };

  for (const instruction of tac) {
    if (instruction.kind === 'copy') {
      load(instruction.arg1, instruction.sourceLine, instruction.sourceName);
      emit('STORE', instruction.result, `Save the accumulator in ${instruction.result}.`, instruction.sourceLine, instruction.sourceName);
      continue;
    }

    if (instruction.kind === 'unary') {
      load(instruction.arg1, instruction.sourceLine, instruction.sourceName);
      if (instruction.operator === 'NEG') {
        emit('NEG', undefined, 'Change the sign of the accumulator.', instruction.sourceLine, instruction.sourceName);
      }
      emit('STORE', instruction.result, `Save the result in ${instruction.result}.`, instruction.sourceLine, instruction.sourceName);
      continue;
    }

    load(instruction.arg1, instruction.sourceLine, instruction.sourceName);
    const right = instruction.arg2 ?? '0';
    const immediate = isNumber(right);
    const opcode = machineOperator((instruction.operator ?? '+') as '+' | '-' | '*' | '/' | '^', immediate);
    emit(opcode, right, `Apply ${instruction.operator} using ${immediate ? `the constant ${right}` : `the value in ${right}`}.`, instruction.sourceLine, instruction.sourceName);
    emit('STORE', instruction.result, `Save the result in ${instruction.result}.`, instruction.sourceLine, instruction.sourceName);
  }

  for (const output of outputVariables) {
    emit('PRINT', output, `Display the final value of ${output}.`, undefined, output);
  }
  emit('HALT', undefined, 'Stop the Simple Computer.', undefined, undefined);
  return code;
}

export function executeMachineCode(code: MachineInstruction[]): MachineExecution {
  const memory: Record<string, number> = {};
  const outputs: MachineOutput[] = [];
  const steps: MachineSnapshot[] = [];
  let accumulator = 0;
  let error: string | undefined;

  for (const instruction of code) {
    try {
      const operand = instruction.operand;
      switch (instruction.opcode) {
        case 'LOAD':
          accumulator = readMemory(memory, requiredOperand(operand));
          break;
        case 'LOADI':
          accumulator = readNumber(requiredOperand(operand));
          break;
        case 'STORE':
          memory[requiredOperand(operand)] = accumulator;
          break;
        case 'ADD': accumulator += readMemory(memory, requiredOperand(operand)); break;
        case 'ADDI': accumulator += readNumber(requiredOperand(operand)); break;
        case 'SUB': accumulator -= readMemory(memory, requiredOperand(operand)); break;
        case 'SUBI': accumulator -= readNumber(requiredOperand(operand)); break;
        case 'MUL': accumulator *= readMemory(memory, requiredOperand(operand)); break;
        case 'MULI': accumulator *= readNumber(requiredOperand(operand)); break;
        case 'DIV': accumulator = divide(accumulator, readMemory(memory, requiredOperand(operand))); break;
        case 'DIVI': accumulator = divide(accumulator, readNumber(requiredOperand(operand))); break;
        case 'POW': accumulator **= readMemory(memory, requiredOperand(operand)); break;
        case 'POWI': accumulator **= readNumber(requiredOperand(operand)); break;
        case 'NEG': accumulator = -accumulator; break;
        case 'PRINT': {
          const name = requiredOperand(operand);
          const value = readMemory(memory, name);
          outputs.push({ name, value });
          break;
        }
        case 'HALT': break;
      }
      if (!Number.isFinite(accumulator)) throw new Error('The calculation produced a value outside the supported numeric range.');
    } catch (runtimeError) {
      error = runtimeError instanceof Error ? runtimeError.message : 'Unknown execution error.';
    }

    steps.push({
      address: instruction.address,
      instruction: formatMachineLine(instruction),
      accumulator,
      memory: { ...memory },
      outputs: outputs.map((item) => ({ ...item })),
      halted: instruction.opcode === 'HALT' || Boolean(error),
      ...(error ? { error } : {}),
    });
    if (instruction.opcode === 'HALT' || error) break;
  }

  return { steps, error };
}

export function formatMachineLine(instruction: MachineInstruction): string {
  return `${String(instruction.address).padStart(2, '0')}  ${instruction.opcode}${instruction.operand ? ` ${instruction.operand}` : ''}`;
}

export function formatTacLine(instruction: TacInstruction): string {
  return formatTacInstruction(instruction);
}

function machineOperator(operator: '+' | '-' | '*' | '/' | '^', immediate: boolean): MachineOpcode {
  const suffix = immediate ? 'I' : '';
  switch (operator) {
    case '+': return `ADD${suffix}` as MachineOpcode;
    case '-': return `SUB${suffix}` as MachineOpcode;
    case '*': return `MUL${suffix}` as MachineOpcode;
    case '/': return `DIV${suffix}` as MachineOpcode;
    case '^': return `POW${suffix}` as MachineOpcode;
  }
}

function isNumber(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Number(value));
}

function requiredOperand(value: string | undefined): string {
  if (value === undefined || value === '') throw new Error('The instruction is missing its operand.');
  return value;
}

function readNumber(value: string): number {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Invalid numeric value '${value}'.`);
  return number;
}

function readMemory(memory: Record<string, number>, name: string): number {
  if (!(name in memory)) throw new Error(`Memory location '${name}' has not been initialized.`);
  return memory[name];
}

function divide(left: number, right: number): number {
  if (right === 0) throw new Error('Runtime error: division by zero.');
  return left / right;
}
