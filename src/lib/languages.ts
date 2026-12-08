// Shared by the browser bundle and the Node server (run with type stripping),
// so this file must stay dependency-free and use erasable TypeScript only.

export const LANGUAGE_IDS = [
  "python",
  "javascript",
  "typescript",
  "go",
  "rust",
  "java",
  "c",
  "cpp",
  "ruby",
  "bash",
  "lua",
  "perl",
  "zig",
] as const;

export type LanguageId = (typeof LANGUAGE_IDS)[number];

export type Language = {
  id: LanguageId;
  label: string;
  /** Source file name the code is written to before running. */
  file: string;
  template: string;
};

export const LANGUAGES: Record<LanguageId, Language> = {
  python: {
    id: "python",
    label: "Python 3",
    file: "main.py",
    template: `def greet(name: str) -> str:
    return f"Hello, {name}!"


print(greet("slothpad"))
`,
  },
  javascript: {
    id: "javascript",
    label: "JavaScript",
    file: "main.js",
    template: `function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet("slothpad"));
`,
  },
  typescript: {
    id: "typescript",
    label: "TypeScript",
    file: "main.ts",
    template: `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("slothpad"));
`,
  },
  go: {
    id: "go",
    label: "Go",
    file: "main.go",
    template: `package main

import "fmt"

func greet(name string) string {
	return fmt.Sprintf("Hello, %s!", name)
}

func main() {
	fmt.Println(greet("slothpad"))
}
`,
  },
  rust: {
    id: "rust",
    label: "Rust",
    file: "main.rs",
    template: `fn greet(name: &str) -> String {
    format!("Hello, {name}!")
}

fn main() {
    println!("{}", greet("slothpad"));
}
`,
  },
  java: {
    id: "java",
    label: "Java",
    file: "Main.java",
    template: `public class Main {
    static String greet(String name) {
        return "Hello, " + name + "!";
    }

    public static void main(String[] args) {
        System.out.println(greet("slothpad"));
    }
}
`,
  },
  c: {
    id: "c",
    label: "C",
    file: "main.c",
    template: `#include <stdio.h>

int main(void) {
    printf("Hello, %s!\\n", "slothpad");
    return 0;
}
`,
  },
  cpp: {
    id: "cpp",
    label: "C++",
    file: "main.cpp",
    template: `#include <iostream>
#include <string>

std::string greet(const std::string& name) {
    return "Hello, " + name + "!";
}

int main() {
    std::cout << greet("slothpad") << std::endl;
    return 0;
}
`,
  },
  ruby: {
    id: "ruby",
    label: "Ruby",
    file: "main.rb",
    template: `def greet(name)
  "Hello, #{name}!"
end

puts greet("slothpad")
`,
  },
  bash: {
    id: "bash",
    label: "Bash",
    file: "main.sh",
    template: `greet() {
  echo "Hello, $1!"
}

greet "slothpad"
`,
  },
  lua: {
    id: "lua",
    label: "Lua",
    file: "main.lua",
    template: `local function greet(name)
  return "Hello, " .. name .. "!"
end

print(greet("slothpad"))
`,
  },
  perl: {
    id: "perl",
    label: "Perl",
    file: "main.pl",
    template: `use strict;
use warnings;

sub greet {
    my ($name) = @_;
    return "Hello, $name!";
}

print greet("slothpad"), "\\n";
`,
  },
  zig: {
    id: "zig",
    label: "Zig",
    file: "main.zig",
    template: `const std = @import("std");

pub fn main() void {
    std.debug.print("Hello, {s}!\\n", .{"slothpad"});
}
`,
  },
};

export function isLanguageId(value: unknown): value is LanguageId {
  return (
    typeof value === "string" &&
    (LANGUAGE_IDS as readonly string[]).includes(value)
  );
}
