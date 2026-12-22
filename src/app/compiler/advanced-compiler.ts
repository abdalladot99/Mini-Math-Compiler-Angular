import { compile } from './compiler';
import type { CompilationResult } from './types';
import { generateTac, optimizeTac, type OptimizationChange, type OptimizationOptions, type TacInstruction } from './intermediate';
import { generateMachineCode, type MachineInstruction } from './simple-computer';

export interface AdvancedCompilationResult extends CompilationResult {
  tac: TacInstruction[];
  optimizedTac: TacInstruction[];
  optimizationChanges: OptimizationChange[];
  outputVariables: string[];
  machineCode: MachineInstruction[];
}

const EMPTY_RESULT = (): Pick<AdvancedCompilationResult, 'tac' | 'optimizedTac' | 'optimizationChanges' | 'outputVariables' | 'machineCode'> => ({
  tac: [],
  optimizedTac: [],
  optimizationChanges: [],
  outputVariables: [],
  machineCode: [],
});

export function compileAdvanced(source: string, options: OptimizationOptions): AdvancedCompilationResult {
  const base = compile(source);
  if (base.errors.length || !base.ast?.length) {
    return { ...base, ...EMPTY_RESULT() };
  }

  const generated = generateTac(base.ast);
  const optimized = optimizeTac(generated.instructions, generated.outputVariables, options);
  const machineCode = generateMachineCode(optimized.instructions, generated.outputVariables);

  return {
    ...base,
    tac: generated.instructions,
    optimizedTac: optimized.instructions,
    optimizationChanges: optimized.changes,
    outputVariables: generated.outputVariables,
    machineCode,
  };
}
