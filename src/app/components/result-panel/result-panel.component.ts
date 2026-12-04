import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import type { ASTNode, CompilationResult, CompilerError, CompilerPhase, SymbolEntry, SymbolTable } from '../../compiler/types';

@Component({
  selector: 'mmc-result-panel',
  standalone: true,
  templateUrl: './result-panel.component.html',
  styleUrl: './result-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultPanelComponent {
  @Input() result: CompilationResult | null = null;
  @Input() selectedPhase: CompilerPhase = 'lexical';
  @Input() isLoading = false;
  @Input() isEmptyInput = false;

  get phaseErrors(): CompilerError[] {
    return this.result?.errors.filter((error) => error.phase === this.selectedPhase) ?? [];
  }

  get tokens() {
    return this.result?.tokens ?? [];
  }

  get symbolEntries(): SymbolEntry[] {
    const table: SymbolTable | null = this.result?.symbolTable ?? null;
    return table ? Array.from(table.values()) : [];
  }

  get astLines(): string[] {
    const nodes = this.selectedPhase === 'semantic'
      ? this.result?.annotatedAst
      : this.result?.ast;
    return nodes ? this.formatAst(nodes) : [];
  }

  private formatAst(nodes: ASTNode[]): string[] {
    const lines: string[] = [];
    const visit = (node: ASTNode, depth: number, label?: string): void => {
      const indent = '  '.repeat(depth);
      const prefix = label ? `${label}: ` : '';
      switch (node.kind) {
        case 'Assignment':
          lines.push(`${indent}${prefix}Assignment  name: ${node.name}`);
          visit(node.value, depth + 1, 'value');
          break;
        case 'BinaryExpr':
          lines.push(`${indent}${prefix}BinaryExpr  operator: ${node.operator}${node.resolvedType ? `  type: ${node.resolvedType}` : ''}`);
          visit(node.left, depth + 1, 'left');
          visit(node.right, depth + 1, 'right');
          break;
        case 'UnaryExpr':
          lines.push(`${indent}${prefix}UnaryExpr  operator: ${node.operator}${node.resolvedType ? `  type: ${node.resolvedType}` : ''}`);
          visit(node.operand, depth + 1, 'operand');
          break;
        case 'Literal':
          lines.push(`${indent}${prefix}Literal  value: ${node.value}  type: ${node.resolvedType ?? node.dataType}`);
          break;
        case 'Variable':
          lines.push(`${indent}${prefix}Variable  name: ${node.name}${node.resolvedType ? `  type: ${node.resolvedType}` : ''}`);
          break;
      }
    };
    nodes.forEach((node) => visit(node, 0));
    return lines;
  }
}
