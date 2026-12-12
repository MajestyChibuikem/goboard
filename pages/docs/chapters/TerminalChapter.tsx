import React from 'react';
import { Copy, Terminal } from 'lucide-react';
import { CodeSnippet, Callout } from '../DocsBlocks';

/** The "terminal" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function TerminalChapter() {
  return (
    <>
      <p>
        Professional developers use the command line (Terminal on macOS/Linux, Git Bash or WSL on Windows) to navigate folders, run build tools, and automate tasks. These ten commands cover 90% of daily terminal work and are required for <strong>Quest 02: 0x00. Shell Basics</strong>.
      </p>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 my-4">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 font-mono uppercase tracking-wider text-[11px] border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-3 px-4">Command</th>
              <th className="py-3 px-4">What It Does</th>
              <th className="py-3 px-4">One-Line Example</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800 font-mono text-[12px]">
            {[
              ['pwd', 'Print working directory (shows full path of where you are)', 'pwd'],
              ['ls', 'List files and folders (-la shows hidden dot-files & permissions)', 'ls -la'],
              ['cd', 'Change directory (use .. to move up one folder)', 'cd 0x00-shell_basics'],
              ['mkdir', 'Create a new directory (-p creates parent folders if needed)', 'mkdir -p /tmp/gouni_lab'],
              ['touch', 'Create an empty file or update its timestamp', 'touch /tmp/gouni_lab/ready.txt'],
              ['cat', 'Print the contents of a file to the terminal screen', 'cat README.md'],
              ['cp', 'Copy a file or folder (-r for directories)', 'cp template.sh 0-current_working_directory'],
              ['mv', 'Move or rename a file or folder', 'mv draft.sh 1-listit'],
              ['rm', 'Delete a file permanently', 'rm old_notes.txt'],
              ['chmod +x', 'Grant execute permission so a script can run as a program', 'chmod +x 1-listit'],
            ].map(([cmd, desc, ex]) => (
              <tr key={cmd}>
                <td className="py-2.5 px-4 font-bold text-neutral-900 dark:text-white">{cmd}</td>
                <td className="py-2.5 px-4 font-sans text-neutral-600 dark:text-neutral-400">{desc}</td>
                <td className="py-2.5 px-4 text-neutral-800 dark:text-neutral-200">{ex}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="text-base font-bold text-neutral-900 dark:text-white pt-2">
        Writing and Running a Two-Line Bash Script
      </h3>
      <p>
        Every executable Bash script in GoBoard quests starts with a <strong>shebang</strong> (<code className="font-mono">#!/bin/bash</code>) on Line 1, which tells the operating system to run the file using the Bash interpreter, followed by your command on Line 2:
      </p>
      <CodeSnippet
        title="Creating & Executing a Bash Script (Quest 2 Pattern)"
        code={`# 1. Create a 2-line script with #!/bin/bash on Line 1
printf "#!/bin/bash\\nls -la\\n" > 1-listit

# 2. Make the script executable
chmod +x 1-listit

# 3. Test it locally in your terminal
./1-listit`}
      />

      <Callout type="warning" title="Be Careful with rm -rf">
        Unlike deleting a file in Windows Explorer or macOS Finder, <code className="font-mono">rm</code> does <strong>not</strong> send files to the Recycle Bin or Trash. Never run <code className="font-mono">rm -rf /</code> or <code className="font-mono">rm -rf *</code> without double-checking your current directory using <code className="font-mono">pwd</code>.
      </Callout>
    </>
  );
}
