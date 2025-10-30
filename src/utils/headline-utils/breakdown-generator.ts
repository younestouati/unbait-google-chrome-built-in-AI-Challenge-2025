/**
 * Generates text breakdown combinations for tabloid-style headlines
 * 
 * Handles the complex logic of creating all possible line arrangements
 * that tabloid websites commonly use. Provides configurable line limits
 * and filtering to ensure balanced, visually appealing layouts.
 */
export class BreakdownGenerator {
    private maxLineLength: number;
    private maxLinesDefault: number;

    /**
     * @param maxLineLengthImbalance - Maximum ratio between longest and shortest line (default: 10)
     * @param defaultMaxLines - Default maximum number of lines to generate (default: 3)
     */
    constructor(
        maxLineLengthImbalance  = 10,
        defaultMaxLines = 3
    ) {
        this.maxLineLength = maxLineLengthImbalance;
        this.maxLinesDefault = defaultMaxLines;
    }

    /**
     * Generate all possible text breakdown variations for tabloid-style headlines
     * Creates layouts from 1-line up to maxLines, which tabloid sites commonly use
     * Filters out arrangements with excessive length imbalances between lines
     * 
     * @param text - The headline text to break down
     * @param maxLines - Maximum number of lines to generate (uses default if not specified)
     */
    generateBreakdowns(text: string, maxLines?: number): string[][] {
        const trimmedText = text.trim();
        const effectiveMaxLines = maxLines ?? this.maxLinesDefault;
        const words = trimmedText.split(' ').filter(word => word.length > 0);
        
        if (words.length === 0) {
            return [[trimmedText]];
        }

        const possibleBreakdowns: string[][] = [];
        const actualMaxLines = Math.min(effectiveMaxLines, words.length);

        // Generate breakdowns for each line count from 1 to maxLines
        for (let lineCount = 1; lineCount <= actualMaxLines; lineCount++) {
            const breakdownsForLineCount = this.generateBreakdownsForLineCount(words, lineCount);
            possibleBreakdowns.push(...breakdownsForLineCount);
        }

        // Filter out breakdowns with unbalanced line lengths
        const filteredBreakdowns = this.filterBalancedBreakdowns(possibleBreakdowns);
        
        // Fallback to single-line if no balanced breakdowns found
        return filteredBreakdowns.length > 0 ? filteredBreakdowns : [[trimmedText]];
    }

    /**
     * Generate breakdowns with a specific number of lines
     * Useful when you need precise control over layout complexity
     */
    generateBreakdownsWithExactLineCount(text: string, lineCount: number): string[][] {
        const trimmedText = text.trim();
        const words = trimmedText.split(' ').filter(word => word.length > 0);
        
        if (words.length === 0 || lineCount > words.length || lineCount < 1) {
            return [[trimmedText]];
        }

        const breakdowns = this.generateBreakdownsForLineCount(words, lineCount);
        const filteredBreakdowns = this.filterBalancedBreakdowns(breakdowns);
        
        return filteredBreakdowns.length > 0 ? filteredBreakdowns : breakdowns;
    }

    /**
     * Check if a breakdown meets balance requirements
     * Public method for external validation
     */
    isBreakdownBalanced(breakdown: string[]): boolean {
        if (breakdown.length === 0) return false;
        if (breakdown.length === 1) return true; // Single line is always balanced

        const lineLengths = breakdown.map(line => line.length);
        const longestLine = Math.max(...lineLengths);
        const shortestLine = Math.min(...lineLengths);
        const lengthRatio = longestLine / shortestLine;

        return lengthRatio < this.maxLineLength;
    }

    /**
     * Get configuration for debugging/monitoring
     */
    getConfiguration(): { maxLineLengthImbalance: number; defaultMaxLines: number } {
        return {
            maxLineLengthImbalance: this.maxLineLength,
            defaultMaxLines: this.maxLinesDefault
        };
    }

    /**
     * Generate all possible breakdowns for a specific number of lines
     * Uses recursive approach to handle any number of lines elegantly
     */
    private generateBreakdownsForLineCount(words: string[], lineCount: number): string[][] {
        if (lineCount === 1) {
            // Single line - just return the full text
            return [[words.join(' ')]];
        }
        
        if (lineCount === words.length) {
            // One word per line
            return [words];
        }
        
        if (lineCount > words.length) {
            // Impossible - can't have more lines than words
            return [];
        }

        const breakdowns: string[][] = [];
        
        // For N-line breakdowns, we need to place N-1 split points
        // Generate all valid combinations of split points
        const splitCombinations = this.generateSplitPointCombinations(words.length, lineCount);
        
        for (const splitPoints of splitCombinations) {
            const breakdown: string[] = [];
            let startIndex = 0;
            
            // Create lines based on split points
            for (const splitPoint of splitPoints) {
                const line = words.slice(startIndex, splitPoint).join(' ');
                breakdown.push(line);
                startIndex = splitPoint;
            }
            
            // Add the final line (remaining words)
            const finalLine = words.slice(startIndex).join(' ');
            breakdown.push(finalLine);
            
            breakdowns.push(breakdown);
        }
        
        return breakdowns;
    }

    /**
     * Generate all valid combinations of split points for breaking text into lines
     * For lineCount lines, we need lineCount-1 split points
     */
    private generateSplitPointCombinations(wordCount: number, lineCount: number): number[][] {
        const splitPointCount = lineCount - 1;
        const combinations: number[][] = [];
        
        // Generate all combinations of split points
        // Split points must be between 1 and wordCount-1 (exclusive of start and end)
        const generateCombinations = (currentCombination: number[], startIndex: number): void => {
            if (currentCombination.length === splitPointCount) {
                combinations.push([...currentCombination]);
                return;
            }
            
            // Try each possible next split point
            for (let i = startIndex; i < wordCount - (splitPointCount - currentCombination.length); i++) {
                currentCombination.push(i);
                generateCombinations(currentCombination, i + 1);
                currentCombination.pop();
            }
        };
        
        generateCombinations([], 1);
        return combinations;
    }

    /**
     * Filter breakdowns to only include those with balanced line lengths
     */
    private filterBalancedBreakdowns(breakdowns: string[][]): string[][] {
        return breakdowns.filter(breakdown => this.isBreakdownBalanced(breakdown));
    }
}