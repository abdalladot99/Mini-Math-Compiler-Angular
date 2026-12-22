import { ChangeDetectionStrategy, Component } from '@angular/core';
import { compileAdvanced, type AdvancedCompilationResult } from './compiler/advanced-compiler';
import { formatTacInstruction, type OptimizationOptions, type TacInstruction } from './compiler/intermediate';
import { executeMachineCode, formatMachineLine, type MachineExecution, type MachineInstruction, type MachineSnapshot } from './compiler/simple-computer';
import type { ASTNode, CompilerError, Token } from './compiler/types';

type StageKey = 'lexical' | 'syntax' | 'semantic' | 'intermediate' | 'optimization' | 'target';

interface StageInfo {
  id: StageKey;
  number: string;
  title: string;
  subtitle: string;
}

interface CodeSample {
  id: string;
  title: string;
  description: string;
  code: string;
}


const UI_TEXT: Record<string, { en: string; ar: string }> = {
  brandSubtitle: { en: 'Interactive Compiler Learning Environment', ar: 'بيئة تعليمية تفاعلية لفهم المترجمات' },
  home: { en: 'Mini Compiler Home', ar: 'الرئيسية – معمل المترجم المصغّر' },
  simulatorReady: { en: 'Simulator Ready', ar: 'المحاكي جاهز' },
  languageEnglish: { en: 'العربية', ar: 'English' },
  darkMode: { en: 'Dark Mode', ar: 'الوضع الداكن' },
  lightMode: { en: 'Light Mode', ar: 'الوضع الفاتح' },
  switchDark: { en: 'Switch to dark mode', ar: 'التبديل إلى الوضع الداكن' },
  switchLight: { en: 'Switch to light mode', ar: 'التبديل إلى الوضع الفاتح' },
  eyebrow: { en: 'INTERACTIVE COMPILER VISUALIZER', ar: 'محاكي تفاعلي لمراحل المترجم' },
  heroTitle1: { en: 'From Source Code', ar: 'من الكود المصدري' },
  heroTitle2: { en: 'to Executable Instructions', ar: 'إلى تعليمات قابلة للتنفيذ' },
  heroDescription: { en: 'Write a small program and explore how a compiler reads, checks, transforms, optimizes, and executes it — one stage at a time.', ar: 'اكتب برنامجًا بسيطًا وشاهد كيف يقرأه المترجم ويفحصه ويحوّله ويحسّنه ثم ينفّذه، مرحلة بعد مرحلة.' },
  tagStages: { en: '6 Compiler Stages', ar: '٦ مراحل للمترجم' },
  tagExamples: { en: 'Ready-to-Use Examples', ar: 'أمثلة جاهزة للتجربة' },
  tagExecution: { en: 'Step-by-Step Execution', ar: 'تنفيذ خطوة بخطوة' },
  sourceCode: { en: 'Source Code', ar: 'الكود المصدري' },
  compiler: { en: 'Compiler', ar: 'المترجم' },
  machine: { en: 'Machine', ar: 'الآلة' },
  sourceLines: { en: 'Source Lines', ar: 'أسطر الكود' },
  tokens: { en: 'Tokens', ar: 'الرموز' },
  variables: { en: 'Variables', ar: 'المتغيرات' },
  errors: { en: 'Errors', ar: 'الأخطاء' },
  symbolTable: { en: 'Symbol table', ar: 'جدول الرموز' },
  needsAttention: { en: 'Needs attention', ar: 'تحتاج إلى مراجعة' },
  noErrors: { en: 'No errors found', ar: 'لا توجد أخطاء' },
  workspace: { en: 'WORKSPACE', ar: 'مساحة العمل' },
  tryCompiler: { en: 'Try the Compiler', ar: 'جرّب المترجم' },
  workspaceDesc: { en: 'Choose an example or write your own code, then select Compile Program.', ar: 'اختر مثالًا جاهزًا أو اكتب الكود الخاص بك، ثم اضغط على «ترجمة البرنامج».' },
  readyExample: { en: 'Ready-made Example', ar: 'مثال جاهز' },
  customCode: { en: 'Custom Code', ar: 'كود مخصص' },
  compiling: { en: 'Compiling...', ar: 'جارٍ التحليل...' },
  compile: { en: 'Compile Program', ar: 'ترجمة البرنامج' },
  copyCode: { en: 'Copy Code', ar: 'نسخ الكود' },
  copied: { en: 'Copied ✓', ar: 'تم النسخ ✓' },
  miniLanguage: { en: 'MINI LANGUAGE', ar: 'لغة مصغّرة' },
  sourceCodeLabel: { en: 'Source Code', ar: 'الكود المصدري' },
  oneStatement: { en: 'One statement per line', ar: 'تعليمة واحدة في كل سطر' },
  optimizationOptions: { en: 'Optimization Options', ar: 'خيارات تحسين الكود' },
  optimizationDesc: { en: 'Enable or disable each technique to compare the results.', ar: 'فعّل أو عطّل كل تقنية لمقارنة النتائج.' },
  constantFolding: { en: 'Constant Folding', ar: 'طيّ الثوابت الحسابية' },
  deadCode: { en: 'Dead Code Elimination', ar: 'حذف الكود غير المستخدم' },
  pipeline: { en: 'COMPILER PIPELINE', ar: 'مراحل المترجم' },
  compilationResults: { en: 'Compilation Results', ar: 'نتائج الترجمة' },
  errorsFound: { en: 'Errors Found', ar: 'تم اكتشاف أخطاء' },
  compilationComplete: { en: 'Compilation Complete', ar: 'اكتملت الترجمة' },
  compilerStages: { en: 'Compiler stages', ar: 'مراحل المترجم' },
  notCompiled: { en: 'Program Not Compiled', ar: 'لم تتم ترجمة البرنامج' },
  reviewCompile: { en: 'Review your code, then select Compile Program.', ar: 'راجع الكود ثم اضغط على «ترجمة البرنامج».' },
  phase: { en: 'PHASE', ar: 'المرحلة' },
  lexicalTitle: { en: 'Lexical Analysis', ar: 'التحليل المعجمي' },
  lexicalDesc: { en: 'Splits source code into tokens and identifies the type of each token.', ar: 'يقسّم الكود إلى رموز (Tokens) ويحدد نوع كل رمز.' },
  tokenCount: { en: 'Tokens', ar: 'رموز' },
  errorOnLine: { en: 'Error on line', ar: 'خطأ في السطر' },
  recognizedLexemes: { en: 'Recognized Lexemes', ar: 'العناصر التي تم التعرّف عليها' },
  selectTokenTrace: { en: 'Select a token to trace it through the compiler.', ar: 'اختر رمزًا لتتبّع ظهوره خلال مراحل المترجم.' },
  tokenType: { en: 'Token Type', ar: 'نوع الرمز' },
  lexeme: { en: 'Lexeme', ar: 'النص المطابق' },
  position: { en: 'Position', ar: 'الموضع' },
  value: { en: 'Value', ar: 'القيمة' },
  selectRowTrace: { en: 'Select any row, then move through the next stages to trace the source line that produced it.', ar: 'اختر أي صف، ثم انتقل إلى المراحل التالية لتتبّع سطر الكود الذي أنشأ هذا الرمز.' },
  noTokens: { en: 'No tokens to display.', ar: 'لا توجد رموز لعرضها.' },
  syntaxTitle: { en: 'Syntax Analysis', ar: 'التحليل النحوي' },
  syntaxDesc: { en: 'Builds a tree that shows how expressions and operations are structured.', ar: 'ينشئ شجرة توضّح تركيب التعبيرات وترتيب العمليات الحسابية.' },
  statements: { en: 'Statements', ar: 'تعليمات' },
  syntaxTreeHint: { en: 'The top-level node represents a statement, while nested nodes represent parts of its expression. For example, multiplication appears below addition because it has higher precedence.', ar: 'العقدة الرئيسية تمثل تعليمة، والعقد المتفرعة تمثل أجزاء التعبير. مثلًا تظهر عملية الضرب داخل الجمع لأنها أعلى أولوية.' },
  noParseTree: { en: 'The parse tree cannot be built because the source code contains a syntax error.', ar: 'لا يمكن إنشاء شجرة التحليل لأن الكود يحتوي على خطأ نحوي.' },
  semanticTitle: { en: 'Semantic Analysis', ar: 'التحليل الدلالي' },
  semanticDesc: { en: 'Checks variable declarations and type consistency, then displays the symbol table.', ar: 'يتحقق من تعريف المتغيرات وتوافق أنواع البيانات، ثم يعرض جدول الرموز.' },
  semanticError: { en: 'Semantic Error', ar: 'خطأ دلالي' },
  variable: { en: 'Variable', ar: 'المتغير' },
  dataType: { en: 'Data Type', ar: 'نوع البيانات' },
  scope: { en: 'Scope', ar: 'النطاق' },
  declaredAt: { en: 'Declared At', ar: 'موضع التعريف' },
  noSymbolTable: { en: 'No symbol table is available.', ar: 'لا يتوفر جدول رموز.' },
  astTypes: { en: 'AST with Inferred Types', ar: 'شجرة AST مع أنواع البيانات المستنتجة' },
  annotatedAst: { en: 'Annotated AST', ar: 'شجرة موضّحة الأنواع' },
  globalScopeHint: { en: 'This educational language uses a single global scope. The first assignment determines a variable\'s type; assigning a different type later is reported as an error.', ar: 'تستخدم اللغة التعليمية نطاقًا عامًا واحدًا. أول إسناد يحدد نوع المتغير، وأي محاولة لإسناد نوع مختلف لاحقًا تُعرض كخطأ.' },
  intermediateTitle: { en: 'Intermediate Code', ar: 'الكود الوسيط' },
  intermediateDesc: { en: 'Converts expressions into simple Three-Address Code (TAC) instructions.', ar: 'يحوّل التعبيرات إلى تعليمات بسيطة من نوع الكود ثلاثي العناوين (TAC).' },
  instructions: { en: 'Instructions', ar: 'تعليمات' },
  tacHint: { en: 'For example,', ar: 'مثلًا،' },
  tacHint2: { en: 'means multiply', ar: 'تعني اضرب' },
  tacHint3: { en: 'and store the result in a temporary variable named', ar: 'واحفظ الناتج في متغير مؤقت اسمه' },
  noIntermediate: { en: 'No intermediate code is available. Fix the earlier compilation errors first.', ar: 'لا يوجد كود وسيط لعرضه. أصلح أخطاء المراحل السابقة أولًا.' },
  optimizationTitle: { en: 'Code Optimization', ar: 'تحسين الكود' },
  optimizationStageDesc: { en: 'Compares the code before and after optimization to remove unnecessary work.', ar: 'يقارن الكود قبل التحسين وبعده لتقليل العمليات غير الضرورية.' },
  changes: { en: 'Changes', ar: 'تغييرات' },
  beforeOptimization: { en: 'Before Optimization', ar: 'قبل التحسين' },
  afterOptimization: { en: 'After Optimization', ar: 'بعد التحسين' },
  whatChanged: { en: 'What Changed?', ar: 'ما الذي تغيّر؟' },
  optimizationLog: { en: 'Optimization log', ar: 'سجل التحسين' },
  noChanges: { en: 'No changes were made. Enable both techniques or load the Basic Walkthrough example to see the difference.', ar: 'لم تحدث تغييرات. فعّل التقنيتين أو اختر مثال «الجولة الأساسية» لمشاهدة الفرق.' },
  targetTitle: { en: 'Target Code & Execution', ar: 'الكود الهدف والتنفيذ' },
  targetDesc: { en: 'The generated instructions run on a simple educational computer that uses an accumulator.', ar: 'تعمل التعليمات الناتجة على كمبيوتر تعليمي مبسط يستخدم المُجمّع (Accumulator).' },
  step: { en: 'Step ▶', ar: 'خطوة ▶' },
  runAll: { en: 'Run All', ar: 'تشغيل الكل' },
  reset: { en: 'Reset ↺', ar: 'إعادة ضبط ↺' },
  simpleComputer: { en: 'Simple Computer Instructions', ar: 'تعليمات الكمبيوتر المبسط' },
  machineInstructions: { en: 'Machine instructions', ar: 'تعليمات الآلة' },
  computerState: { en: 'Computer State', ar: 'حالة الكمبيوتر' },
  liveState: { en: 'Live state', ar: 'الحالة الحالية' },
  accumulator: { en: 'ACCUMULATOR', ar: 'المُجمّع' },
  programCounter: { en: 'PROGRAM COUNTER', ar: 'عداد التعليمات' },
  memory: { en: 'Memory', ar: 'الذاكرة' },
  memoryEmpty: { en: 'Memory is empty until execution starts.', ar: 'الذاكرة فارغة حتى يبدأ التنفيذ.' },
  programOutput: { en: 'Program Output', ar: 'ناتج البرنامج' },
  outputAfterPrint: { en: 'Output will appear here after a PRINT instruction.', ar: 'سيظهر الناتج هنا بعد تنفيذ تعليمة PRINT.' },
  runtimeError: { en: 'Runtime Error', ar: 'خطأ أثناء التشغيل' },
  executionSuccess: { en: 'Execution completed successfully.', ar: 'اكتمل التنفيذ بنجاح.' },
  stepHint: { en: 'Select Step to follow each instruction and watch the accumulator and memory change. Run All executes the program to completion.', ar: 'اضغط «خطوة» لمتابعة كل تعليمة ومشاهدة تغيّر المُجمّع والذاكرة. «تشغيل الكل» ينفذ البرنامج حتى النهاية.' },
  targetUnavailable: { en: 'Target code is generated only after the first three compilation stages succeed.', ar: 'لا يتم توليد الكود الهدف إلا بعد نجاح أول ثلاث مراحل من الترجمة.' },
  traceSelected: { en: 'TRACE SELECTED SOURCE', ar: 'تتبّع العنصر المحدد' },
  previousStage: { en: '← Previous Stage', ar: 'المرحلة السابقة ←' },
  nextStage: { en: 'Next Stage →', ar: '→ المرحلة التالية' },
  stage: { en: 'Stage', ar: 'المرحلة' },
  of: { en: 'of', ar: 'من' },
  bigPicture: { en: 'THE BIG PICTURE', ar: 'الصورة الكاملة' },
  howCompilerWorks: { en: 'How Does a Compiler Work?', ar: 'كيف يعمل المترجم؟' },
  bigPictureDesc: { en: 'Each stage takes the output of the previous stage and adds another layer of meaning.', ar: 'تستقبل كل مرحلة ناتج المرحلة السابقة وتضيف إليه مستوى جديدًا من الفهم.' },
  recognizes: { en: 'Recognizes words and symbols', ar: 'يتعرّف على الكلمات والرموز' },
  recognizesDesc: { en: 'Identifies numbers, variable names, and operators such as addition and multiplication.', ar: 'يحدد الأرقام وأسماء المتغيرات والعمليات مثل الجمع والضرب.' },
  understands: { en: 'Understands program structure', ar: 'يفهم تركيب البرنامج' },
  understandsDesc: { en: 'Builds a tree that shows which operations take precedence.', ar: 'ينشئ شجرة توضّح أولوية العمليات الحسابية.' },
  checksMeaning: { en: 'Checks program meaning', ar: 'يتحقق من معنى البرنامج' },
  checksMeaningDesc: { en: 'Validates variable declarations and data types.', ar: 'يتأكد من تعريف المتغيرات وصحة أنواع البيانات.' },
  createsTac: { en: 'Creates intermediate steps', ar: 'ينشئ خطوات وسيطة' },
  createsTacDesc: { en: 'Breaks complex expressions into small temporary operations.', ar: 'يقسّم التعبيرات المعقدة إلى عمليات صغيرة باستخدام متغيرات مؤقتة.' },
  removesWork: { en: 'Removes unnecessary work', ar: 'يحذف العمليات غير الضرورية' },
  removesWorkDesc: { en: 'Evaluates constants early and removes unused assignments.', ar: 'يحسب الثوابت مسبقًا ويحذف الإسنادات غير المستخدمة.' },
  generatesMachine: { en: 'Generates machine instructions', ar: 'ينشئ تعليمات الآلة' },
  generatesMachineDesc: { en: 'Runs them on the virtual computer and displays the program output.', ar: 'يشغّل التعليمات على الكمبيوتر الافتراضي ويعرض ناتج البرنامج.' },
  restoreExample: { en: '↺ Restore Basic Example', ar: '↺ استعادة المثال الأساسي' },
  footer: { en: 'MINI COMPILER LAB · EDUCATIONAL SIMULATION', ar: 'معمل المترجم المصغّر · محاكاة تعليمية' },
  characters: { en: 'characters', ar: 'حرفًا' },
  lines: { en: 'lines', ar: 'أسطر' },
  line: { en: 'line', ar: 'السطر' },
  noTac: { en: 'No TAC available', ar: 'لا يتوفر كود وسيط (TAC)' },
  noOptimizedTac: { en: 'No optimized TAC', ar: 'لا يتوفر كود وسيط محسّن' },
  stageLexical: { en: 'Lexical', ar: 'معجمي' },
  stageSyntax: { en: 'Syntax', ar: 'نحوي' },
  stageSemantic: { en: 'Semantic', ar: 'دلالي' },
  stageTac: { en: 'TAC', ar: 'الكود الوسيط' },
  stageOptimize: { en: 'Optimize', ar: 'تحسين' },
  stageTarget: { en: 'Target Code', ar: 'الكود الهدف' },
  subLexical: { en: 'Tokenization', ar: 'تقسيم الرموز' },
  subSyntax: { en: 'Parsing', ar: 'بناء شجرة التحليل' },
  subSemantic: { en: 'Type & Scope Checks', ar: 'فحص النوع والنطاق' },
  subTac: { en: 'Intermediate Code', ar: 'الكود الوسيط' },
  subOptimize: { en: 'Code Optimization', ar: 'تحسين الكود' },
  subTarget: { en: 'Machine Code', ar: 'تعليمات الآلة' },
  sampleBasic: { en: 'Basic Walkthrough', ar: 'الجولة الأساسية' },
  samplePrecedence: { en: 'Operator Precedence', ar: 'أولوية العمليات' },
  sampleUndefined: { en: 'Undefined Variable', ar: 'متغير غير معرّف' },
  sampleType: { en: 'Type Mismatch', ar: 'اختلاف نوع البيانات' },
  sampleSyntax: { en: 'Syntax Error', ar: 'خطأ نحوي' },
  sampleRuntime: { en: 'Runtime Error', ar: 'خطأ أثناء التشغيل' },
  descBasic: { en: 'Walk through all six stages with a constant expression and an unused assignment to demonstrate optimization.', ar: 'مرّ بالمراحل الست باستخدام تعبير ثابت وإسناد غير مستخدم لمشاهدة طريقة التحسين.' },
  descPrecedence: { en: 'Compare an expression with parentheses to one without them.', ar: 'قارن بين تعبير يحتوي على أقواس وآخر بدون أقواس.' },
  descUndefined: { en: 'See how the semantic analyzer detects a variable used before it is declared.', ar: 'شاهد كيف يكتشف التحليل الدلالي استخدام متغير قبل تعريفه.' },
  descType: { en: 'A variable starts as an integer, then the program attempts to assign a float to it.', ar: 'يبدأ المتغير كعدد صحيح، ثم يحاول البرنامج إسناد عدد عشري إليه.' },
  descSyntax: { en: 'A closing parenthesis is missing. Check the error message and its location.', ar: 'يوجد قوس إغلاق مفقود. راجع رسالة الخطأ ومكانه.' },
  descRuntime: { en: 'The program passes compilation, but division by zero is detected during execution.', ar: 'يجتاز البرنامج مراحل الترجمة، لكن يتم اكتشاف القسمة على صفر أثناء التنفيذ.' },
  customDescription: { en: 'Write your own program or choose a sample.', ar: 'اكتب برنامجك أو اختر مثالًا جاهزًا.' },
  astAssignment: { en: 'Assignment', ar: 'إسناد' },
  astValue: { en: 'value', ar: 'القيمة' },
  astBinary: { en: 'Binary', ar: 'عملية ثنائية' },
  astLeft: { en: 'left', ar: 'يسار' },
  astRight: { en: 'right', ar: 'يمين' },
  astUnary: { en: 'Unary', ar: 'عملية أحادية' },
  astOperand: { en: 'operand', ar: 'المعامل' },
  astNumber: { en: 'Number', ar: 'رقم' },
  astVariable: { en: 'Variable', ar: 'متغير' },
  global: { en: 'Global', ar: 'عام' },
  constantFoldingName: { en: 'Constant folding', ar: 'طيّ الثوابت' },
  deadCodeName: { en: 'Dead-code elimination', ar: 'حذف الكود غير المستخدم' },
  explainConstantBinary: { en: 'The operation uses two constant numbers, so the compiler calculates it during compilation.', ar: 'تستخدم العملية عددين ثابتين، لذلك يحسب المترجم الناتج أثناء الترجمة.' },
  explainConstantUnary: { en: 'The sign operation is applied to the constant before the program runs.', ar: 'يتم تطبيق تغيير الإشارة على العدد الثابت قبل تشغيل البرنامج.' },
  explainDeadCode: { en: 'The value is never used to produce the program output.', ar: 'لا يتم استخدام هذه القيمة في حساب ناتج البرنامج.' },
};

@Component({
  selector: 'mmc-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  readonly stages: StageInfo[] = [
    { id: 'lexical', number: '01', title: 'Lexical', subtitle: 'Tokenization' },
    { id: 'syntax', number: '02', title: 'Syntax', subtitle: 'Parsing' },
    { id: 'semantic', number: '03', title: 'Semantic', subtitle: 'Type & Scope Checks' },
    { id: 'intermediate', number: '04', title: 'TAC', subtitle: 'Intermediate Code' },
    { id: 'optimization', number: '05', title: 'Optimize', subtitle: 'Code Optimization' },
    { id: 'target', number: '06', title: 'Target Code', subtitle: 'Machine Code' },
  ];

  readonly samples: CodeSample[] = [
    {
      id: 'basic',
      title: 'Basic Walkthrough',
      description: 'Walk through all six stages with a constant expression and an unused assignment to demonstrate optimization.',
      code: '# Calculate the final total\nprice = 12\ntax = 3\ndiscount = 2 * 3\nsubtotal = price + tax + discount\ntotal = subtotal - 4\nunused = 99\n',
    },
    {
      id: 'precedence',
      title: 'Operator Precedence',
      description: 'Compare an expression with parentheses to one without them.',
      code: 'first = 2 + 3 * 4\nsecond = (2 + 3) * 4\nresult = first + second\n',
    },
    {
      id: 'undefined',
      title: 'Undefined Variable',
      description: 'See how the semantic analyzer detects a variable used before it is declared.',
      code: 'total = price + tax\nprice = 100\ntax = 15\n',
    },
    {
      id: 'type',
      title: 'Type Mismatch',
      description: 'A variable starts as an integer, then the program attempts to assign a float to it.',
      code: 'score = 10\nscore = 10.5\nresult = score + 1\n',
    },
    {
      id: 'syntax',
      title: 'Syntax Error',
      description: 'A closing parenthesis is missing. Check the error message and its location.',
      code: 'result = (8 + 2 * 3\nnext = 7\n',
    },
    {
      id: 'runtime',
      title: 'Runtime Error',
      description: 'The program passes compilation, but division by zero is detected during execution.',
      code: 'number = 10\nzero = 0\nresult = number / zero\n',
    },
  ];

  theme: 'light' | 'dark' = 'light';
  language: 'en' | 'ar' = 'en';

  get direction(): 'ltr' | 'rtl' { return this.language === 'ar' ? 'rtl' : 'ltr'; }

  tr(key: string): string {
    const item = UI_TEXT[key];
    return item ? item[this.language] : key;
  }

  stageTitle(stage: StageInfo): string { return this.tr(({ lexical: 'stageLexical', syntax: 'stageSyntax', semantic: 'stageSemantic', intermediate: 'stageTac', optimization: 'stageOptimize', target: 'stageTarget' } as const)[stage.id]); }
  stageSubtitle(stage: StageInfo): string { return this.tr(({ lexical: 'subLexical', syntax: 'subSyntax', semantic: 'subSemantic', intermediate: 'subTac', optimization: 'subOptimize', target: 'subTarget' } as const)[stage.id]); }
  sampleTitle(sample: CodeSample): string { return this.tr(({ basic: 'sampleBasic', precedence: 'samplePrecedence', undefined: 'sampleUndefined', type: 'sampleType', syntax: 'sampleSyntax', runtime: 'sampleRuntime' } as Record<string, string>)[sample.id] ?? 'customCode'); }
  code = this.samples[0].code;
  selectedSample = 'basic';
  selectedStage: StageKey = 'lexical';
  result: AdvancedCompilationResult | null = null;
  selectedToken: Token | null = null;
  isCompiling = false;
  copied = false;
  constantFolding = true;
  deadCodeElimination = true;
  execution: MachineExecution | null = null;
  executionIndex = -1;

  constructor() {
    try {
      const savedTheme = localStorage.getItem('mini-compiler-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') this.theme = savedTheme;
      const savedLanguage = localStorage.getItem('mini-compiler-language');
      if (savedLanguage === 'ar' || savedLanguage === 'en') this.language = savedLanguage;
    } catch {
      // Keep the default light theme when browser storage is unavailable.
    }
    this.applyDocumentLanguage();
    this.compileProgram();
  }

  toggleLanguage(): void {
    this.language = this.language === 'en' ? 'ar' : 'en';
    try { localStorage.setItem('mini-compiler-language', this.language); } catch { /* Language switching still works for this session. */ }
    this.applyDocumentLanguage();
  }

  private applyDocumentLanguage(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = this.language;
      document.documentElement.dir = this.direction;
      document.title = this.language === 'ar' ? 'معمل المترجم المصغّر | محاكي تفاعلي للمترجم' : 'Mini Compiler Lab | Interactive Compiler Visualizer';
    }
  }

  toggleTheme(): void {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem('mini-compiler-theme', this.theme);
    } catch {
      // Theme switching still works for the current session.
    }
  }

  get lineNumbers(): number[] {
    return Array.from({ length: Math.max(1, this.code.split('\n').length) }, (_, index) => index + 1);
  }

  get sampleDescription(): string {
    const key = ({ basic: 'descBasic', precedence: 'descPrecedence', undefined: 'descUndefined', type: 'descType', syntax: 'descSyntax', runtime: 'descRuntime' } as Record<string, string>)[this.selectedSample];
    return key ? this.tr(key) : this.tr('customDescription');
  }

  get tokenCount(): number {
    return this.result?.tokens.filter((token) => token.type !== 'EOF').length ?? 0;
  }

  get variableCount(): number {
    return this.result?.symbolTable?.size ?? 0;
  }

  get errorCount(): number {
    return this.result?.errors.length ?? 0;
  }

  get currentStageIndex(): number {
    return this.stages.findIndex((stage) => stage.id === this.selectedStage);
  }

  get stageErrors(): CompilerError[] {
    const phase = this.selectedStage === 'lexical' || this.selectedStage === 'syntax' || this.selectedStage === 'semantic'
      ? this.selectedStage
      : null;
    return phase ? (this.result?.errors.filter((error) => error.phase === phase) ?? []) : [];
  }

  get tokens(): Token[] {
    return this.result?.tokens.filter((token) => token.type !== 'EOF') ?? [];
  }

  get tacBeforeText(): string {
    return this.result?.tac.map((instruction) => formatTacInstruction(instruction)).join('\n') || this.tr('noTac');
  }

  get tacAfterText(): string {
    return this.result?.optimizedTac.map((instruction) => formatTacInstruction(instruction)).join('\n') || this.tr('noOptimizedTac');
  }

  get symbolEntries() {
    return this.result?.symbolTable ? Array.from(this.result.symbolTable.values()) : [];
  }

  get astLines(): string[] {
    return this.result?.ast ? this.formatAst(this.result.ast) : [];
  }

  get annotatedAstLines(): string[] {
    return this.result?.annotatedAst ? this.formatAst(this.result.annotatedAst, true) : [];
  }

  get currentMachineState(): MachineSnapshot {
    const current = this.executionIndex >= 0 ? this.execution?.steps[this.executionIndex] : undefined;
    return current ?? {
      address: -1,
      instruction: 'Execution has not started yet',
      accumulator: 0,
      memory: {},
      outputs: [],
      halted: false,
    };
  }

  get machineMemoryEntries(): Array<[string, number]> {
    return Object.entries(this.currentMachineState.memory).sort(([a], [b]) => a.localeCompare(b));
  }

  get executionFinished(): boolean {
    return Boolean(this.execution?.steps.length && this.executionIndex >= this.execution.steps.length - 1);
  }

  get executionError(): string | undefined {
    return this.currentMachineState.error;
  }

  get selectedTraceText(): string {
    if (!this.selectedToken) return this.tr('selectTokenTrace');
    const token = this.selectedToken;
    if (token.type === 'IDENTIFIER') {
      const entry = this.result?.symbolTable?.get(token.lexeme);
      if (entry) return this.language === 'ar'
        ? `المتغير ${token.lexeme} موجود في جدول الرموز ونوعه ${entry.type === 'Integer' ? 'عدد صحيح' : 'عدد عشري'} ونطاقه عام. يمكنك تتبّع التعليمات التي تستخدمه في المراحل التالية.`
        : `The variable ${token.lexeme} is in the symbol table with type ${entry.type} and scope ${entry.scope}. You can follow the instructions that use it in the next stages.`;
      return this.language === 'ar'
        ? `المعرّف ${token.lexeme} ظهر في السطر ${token.position.line}. راجع رسالة التحليل الدلالي إذا كان غير معرّف.`
        : `The identifier ${token.lexeme} appears on line ${token.position.line}. Check the semantic analysis message if it is undeclared.`;
    }
    return this.language === 'ar'
      ? `الرمز من النوع ${token.type} وقيمته ${token.lexeme} ظهر في السطر ${token.position.line}. يمكنك العثور عليه في شجرة التحليل أو في التعليمات الناتجة من هذا السطر.`
      : `The ${token.type} token ${token.lexeme} appears on line ${token.position.line}. You can find it in the syntax tree or the instructions generated from that line.`;
  }

  displayError(message: string): string {
    if (this.language === 'en') return message;
    let match = message.match(/^Undefined variable '(.+)'$/);
    if (match) return `المتغير «${match[1]}» غير معرّف قبل استخدامه.`;
    match = message.match(/^Type mismatch for '(.+?)': it was first assigned (Integer|Float), but this assignment produces (Integer|Float)\.$/);
    if (match) return `اختلاف في نوع المتغير «${match[1]}»: تم تعريفه أولًا كـ ${match[2] === 'Integer' ? 'عدد صحيح' : 'عدد عشري'}، بينما ينتج الإسناد الحالي ${match[3] === 'Integer' ? 'عددًا صحيحًا' : 'عددًا عشريًا'}.`;
    match = message.match(/^Unexpected character '(.+)'$/);
    if (match) return `رمز غير متوقع: «${match[1]}».`;
    match = message.match(/^Unexpected token '(.+)' after expression$/);
    if (match) return `رمز غير متوقع «${match[1]}» بعد التعبير.`;
    if (message.includes("Expected ')' after expression")) return 'قوس الإغلاق ) مفقود بعد التعبير.';
    if (message === 'Expected expression') return 'كان المترجم يتوقع تعبيرًا أو قيمة هنا.';
    if (message.includes('division by zero')) return 'خطأ أثناء التشغيل: لا يمكن القسمة على صفر.';
    if (message.includes('outside the supported numeric range')) return 'ناتج العملية خارج النطاق الرقمي المدعوم.';
    if (message.includes('has not been initialized')) return 'تمت محاولة قراءة متغير من الذاكرة قبل تخزين قيمة به.';
    return message;
  }

  machineDescription(description: string): string {
    if (this.language === 'en') return description;
    const exact: Record<string, string> = {
      'Change the sign of the accumulator.': 'اعكس إشارة القيمة الموجودة في المُجمّع.',
      'Stop the Simple Computer.': 'أوقف عمل الكمبيوتر المبسط.',
    };
    if (exact[description]) return exact[description];
    let m = description.match(/^Put the constant (.+) in the accumulator\.$/);
    if (m) return `ضع العدد الثابت ${m[1]} في المُجمّع.`;
    m = description.match(/^Load the value stored in (.+)\.$/);
    if (m) return `حمّل القيمة المخزنة في ${m[1]}.`;
    m = description.match(/^Save the (?:accumulator|result) in (.+)\.$/);
    if (m) return `احفظ الناتج في ${m[1]}.`;
    m = description.match(/^Apply (.+) using the constant (.+)\.$/);
    if (m) return `نفّذ العملية ${m[1]} باستخدام العدد الثابت ${m[2]}.`;
    m = description.match(/^Apply (.+) using the value in (.+)\.$/);
    if (m) return `نفّذ العملية ${m[1]} باستخدام القيمة الموجودة في ${m[2]}.`;
    m = description.match(/^Display the final value of (.+)\.$/);
    if (m) return `اعرض القيمة النهائية للمتغير ${m[1]}.`;
    return description;
  }

  optimizationTechnique(name: string): string {
    if (this.language === 'en') return name;
    return name.toLowerCase().includes('constant') ? this.tr('constantFoldingName') : this.tr('deadCodeName');
  }

  optimizationExplanation(explanation: string): string {
    if (this.language === 'en') return explanation;
    if (explanation.startsWith('The operation uses two constant')) return this.tr('explainConstantBinary');
    if (explanation.startsWith('The sign operation')) return this.tr('explainConstantUnary');
    if (explanation.startsWith('The value')) return `القيمة «${(explanation.match(/'([^']+)'/) ?? [,''])[1]}» لا يتم استخدامها لإنتاج ناتج البرنامج.`;
    return explanation;
  }

  onCodeInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    this.code = target.value;
    this.selectedSample = 'custom';
  }

  onSampleChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const sample = this.samples.find((item) => item.id === target.value);
    if (!sample) return;
    this.selectedSample = sample.id;
    this.code = sample.code;
    this.selectedToken = null;
    this.compileProgram();
  }

  toggleConstantFolding(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.constantFolding = target.checked;
  }

  toggleDeadCodeElimination(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.deadCodeElimination = target.checked;
  }

  compileProgram(): void {
    this.isCompiling = true;
    this.selectedToken = null;
    this.execution = null;
    this.executionIndex = -1;
    try {
      const options: OptimizationOptions = {
        constantFolding: this.constantFolding,
        deadCodeElimination: this.deadCodeElimination,
      };
      this.result = compileAdvanced(this.code, options);
    } catch (error) {
      this.result = null;
      console.error('Compiler error:', error);
    } finally {
      this.isCompiling = false;
    }
  }

  selectStage(stage: StageKey): void {
    this.selectedStage = stage;
  }

  previousStage(): void {
    if (this.currentStageIndex > 0) this.selectedStage = this.stages[this.currentStageIndex - 1].id;
  }

  nextStage(): void {
    if (this.currentStageIndex < this.stages.length - 1) this.selectedStage = this.stages[this.currentStageIndex + 1].id;
  }

  selectToken(token: Token): void {
    this.selectedToken = token;
  }

  isSourceLineSelected(line: number): boolean {
    return this.selectedToken?.position.line === line;
  }

  isTacSelected(instruction: TacInstruction): boolean {
    return Boolean(this.selectedToken && instruction.sourceLine === this.selectedToken.position.line);
  }

  isMachineLineSelected(instruction: MachineInstruction): boolean {
    return Boolean(this.selectedToken && instruction.sourceLine === this.selectedToken.position.line);
  }

  isOptimizationSelected(before: string, after: string): boolean {
    return Boolean(this.selectedToken && (before.includes(this.selectedToken.lexeme) || after.includes(this.selectedToken.lexeme)));
  }

  formatTac(instruction: TacInstruction): string {
    return formatTacInstruction(instruction);
  }

  formatMachine(instruction: MachineInstruction): string {
    return formatMachineLine(instruction);
  }

  stepMachine(): void {
    if (!this.result?.machineCode.length) return;
    if (!this.execution) this.execution = executeMachineCode(this.result.machineCode);
    if (this.executionIndex < this.execution.steps.length - 1) this.executionIndex++;
  }

  runMachine(): void {
    if (!this.result?.machineCode.length) return;
    if (!this.execution) this.execution = executeMachineCode(this.result.machineCode);
    this.executionIndex = this.execution.steps.length - 1;
  }

  resetMachine(): void {
    this.execution = null;
    this.executionIndex = -1;
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code);
      this.copied = true;
      setTimeout(() => this.copied = false, 1400);
    } catch {
      this.copied = false;
    }
  }

  restoreExample(): void {
    this.selectedSample = 'basic';
    this.code = this.samples[0].code;
    this.selectedStage = 'lexical';
    this.compileProgram();
  }

  private formatAst(nodes: ASTNode[], includeTypes = false): string[] {
    const lines: string[] = [];
    const visit = (node: ASTNode, depth: number, label?: string): void => {
      const indent = '  '.repeat(depth);
      const prefix = label ? `${label}: ` : '';
      const type = includeTypes && 'resolvedType' in node && node.resolvedType ? `  [${node.resolvedType}]` : '';
      switch (node.kind) {
        case 'Assignment':
          lines.push(`${indent}${prefix}${this.tr('astAssignment')}: ${node.name}`);
          visit(node.value, depth + 1, this.tr('astValue'));
          break;
        case 'BinaryExpr':
          lines.push(`${indent}${prefix}${this.tr('astBinary')}: ${node.operator}${type}`);
          visit(node.left, depth + 1, this.tr('astLeft'));
          visit(node.right, depth + 1, this.tr('astRight'));
          break;
        case 'UnaryExpr':
          lines.push(`${indent}${prefix}${this.tr('astUnary')}: ${node.operator}${type}`);
          visit(node.operand, depth + 1, this.tr('astOperand'));
          break;
        case 'Literal':
          lines.push(`${indent}${prefix}${this.tr('astNumber')}: ${node.value}${type || `  [${node.dataType}]`}`);
          break;
        case 'Variable':
          lines.push(`${indent}${prefix}${this.tr('astVariable')}: ${node.name}${type}`);
          break;
      }
    };
    nodes.forEach((node) => visit(node, 0));
    return lines;
  }
}
