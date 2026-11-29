# Lab13_AI_Agents_Code_Quality.pdf

40 pagine


## Pagina 1 — 1 immagini/figure: guardare il PNG

AI AGENTS AND
CODE QUALITY
Alessandro Bocci
name.surname@unipi.it
Advanced Software Engineering (Lab)
27/11/2026


## Pagina 2 — 1 immagini/figure: guardare il PNG

What will you do?
How do an AI agent, local checks and the CI/CD pipeline fit together?
Give the agent the rules, the constraints, the objective of the project
Prepare local checks.
Run the checks on every commit, automatically.
Integrate everything in your pipeline.


## Pagina 3 — 1 immagini/figure: guardare il PNG

Software prerequisites
• Python 3.12 and a virtual environment.
• VS Code with GitHub Copilot in Agent mode: the agent harness of today.
• You can also use another agent: Codex, Claude Code, Gemini CLI, etc.
• Git, and a GitHub repository where you can push and open pull requests.
• The application of the previous labs, or your own project: see the next slide.


## Pagina 4 — 1 immagini/figure: guardare il PNG

Which project will you use?
The Lab 11 solution
•
The zip of the Lab 11 reference solution, as a base.
•
It has everything of Labs 8 to 11: HTTPS, analysis, login, 
threat model, audit log.
•
Its code is not formatted with Ruff yet: you will see the first 
run.
Your own project
•
Python 3.12, with pytest tests that pass.
•
On GitHub: you can push, Actions are enabled, no secrets in 
the repository.
•
Its pipeline can be the one of Lab 7 or later.
•
Task 5 is written for the Lab 11 application: pick a change of 
the same size.


## Pagina 5 — 2 immagini/figure: guardare il PNG

Previously in ASE...
Lab 1
AI-assisted coding and human review.
Lab 6
Tests that tell you if something broke.
Lab 7
Continuous Integration with GitHub Actions.
Labs 8-11
An application that is protected, analysed, with login, and a threat model.
Today
All of it, in one way of working with an AI agent.
This is an integration lab: it replaces none of the previous ones.


## Pagina 6 — 6 immagini/figure: guardare il PNG

The big picture
AGENTS.md
rules and commands
Tells the agent 
how the project 
works and how to 
check its work.
You + agent
write the code
The agent, run by 
its harness, writes 
code and can run 
the checks itself.
Local checks
Ruff via pre-commit
Run on every 
commit: fast 
feedback.
GitHub CI
Ruff, tests, analysis
The same checks 
again on a clean 
machine, plus the 
tests and the 
analysis.
Pull request
human review
You read the diff 
and the evidence 
of CI, then decide.
Each piece covers what the others cannot.


## Pagina 7 — 2 immagini/figure: guardare il PNG

An AI agent: a quick recap
Unlike a chatbot, an AI agent works towards a goal: it plans, edits files, runs commands and reads the 
results.
PLAN
choose steps
ACT
edit, run
OBSERVE
read results
ITERATE
refine
Act and observe: the harness runs Ruff and pytest for the agent, if it 
knows the commands.
You still approve changes, inspect diffs, and judge the result.


## Pagina 8 — 5 immagini/figure: guardare il PNG

The harness: what runs the agent
Model
reasons, writes text and code
Harness
runs the loop around the model
Your project
files, terminal, Git
Tools
Read, search, edit, run a 
command. The agent can only use 
the tools the harness gives it.
Context
Your question, the files it read, 
and the instructions of the 
project, such as AGENTS.md.
Permissions
What it may do alone, and what 
asks for your approval.
Our reference harness is Copilot Agent mode in VS Code. Other harnesses exist, and VS Code can run agents in different ones: same idea, 
but menus, tools and files change.
The model proposes. The harness acts, inside the limits you set.


## Pagina 9 — 4 immagini/figure: guardare il PNG

Agents need guardrails
A guardrail guides, limits or checks what an agent does. Three kinds work together.
Instructions
AGENTS.md
•
Explain the rules of the 
project
•
Guide the choices of the 
agent
•
Can be misunderstood, or 
ignored
Harness limits
tools and approvals
•
Decide which tools the 
agent has
•
Can ask your approval for 
risky actions
•
Depend on the harness and 
its settings
Automatic checks
Ruff, pytest, CI
•
Run explicit commands
•
Produce pass or fail 
evidence
•
Enforce the properties you 
select
Instructions guide, the harness limits, linter, tests and CI verify.


## Pagina 10 — 3 immagini/figure: guardare il PNG

Instructions for the agent
• A repository has conventions that the model cannot guess.
• It documents the rules, the architecture and the commands to run.
• The harness reads it and loads it into the context of the agent.
• Check that your harness really uses the file: not all of them do, or in the same 
way.
AGENTS.md is a Markdown file at the root of the repository: it tells AI agents how the project works and how to check 
their work.
Instructions are reusable context, not an automatic quality gate.


## Pagina 11 — 3 immagini/figure: guardare il PNG

What goes in AGENTS.md
# Project instructions
## Context
- What the project is, the stack,
  and where things are.
## Rules
- What must never break.
- What to ask before doing it.
## Validate before finishing
- The exact commands,
  from the repository root.
Context
What the project is. Where the services, the tests 
and the contracts are.
Rules
What not to break: contracts, security, tests. What 
to ask first: new dependencies.
Validation
The commands that must pass. If a command does 
not work from the root, the agent will not run it.
Short, specific, and true: an agent will believe every line.


## Pagina 12 — 3 immagini/figure: guardare il PNG

What is a linter?
A linter reads your code without running it and flags likely bugs, unused code and style problems.
Linter
Deeper static analysis
Looks for
Style, unused code, common mistakes
Data flows, type errors, vulnerabilities
Scope
Mostly one file at a time, by pattern
Across functions and files
Speed
Very fast: on every save or commit
Slower: often run in CI
Examples
Ruff, Flake8, Pylint, Bandit (Lab 9)
CodeQL, Semgrep, mypy
Both analyse code without running it. The line between them is blurry.


## Pagina 13 — 3 immagini/figure: guardare il PNG

What is Ruff?
Ruff is a very fast Python linter and code formatter, written in Rust.
Lint
ruff check
Finds problems: unused imports, likely bugs. 
Some can be fixed automatically.
Format
ruff format
Rewrites the code in one consistent style.
One configuration for everyone: developers, AI agents and CI.


## Pagina 14 — 2 immagini/figure: guardare il PNG

Read a Ruff finding
# example.py
import os
def add(a, b):
    return a + b
$ ruff check --output-format concise .
example.py:1:8: F401 [*] `os` imported but unused
Found 1 error.
[*] 1 fixable with the `--fix` option.
1
example.py:1:8: file, 
line and column.
2
F401: the rule code. 
Look it up in the 
Ruff docs.
3
Fixable: a finding 
marked [*] can be 
fixed by Ruff (--fix).
4
The message: os is 
imported but unused, in 
plain words.
The exact output depends on the version of Ruff: the default output also shows the code.


## Pagina 15 — 3 immagini/figure: guardare il PNG

What is pre-commit?
pre-commit runs checks (via hooks) automatically on git commit, before the commit is created.
git add
git commit
hooks
pre-commit
commit created
commit blocked
pass
fail
A hook is a mechanism that automatically triggers an action when a specific event occurs during an 
AI coding agent's workflow.
Hooks can run any command: linters, formatters, even tests.
Hooks can be skipped (--no-verify): CI must repeat the checks.


## Pagina 16 — 4 immagini/figure: guardare il PNG

First run: two pitfalls
The mass reformat
•
Turning on ruff-format in a project that was 
never formatted can rewrite many files at 
once.
•
Commit it alone, before the feature: the next 
diff stays small.
git commit -m "Apply Ruff formatting"
Version drift
•
pip install ruff and the rev of the hook 
can be different versions: local and CI then 
disagree.
•
Use the same version everywhere.
rev: v0.17.3  =  ruff==0.17.3
Small diffs to review, reproducible results.


## Pagina 17 — 2 immagini/figure: guardare il PNG

Read a failed hook
$ git commit -m "Add local quality checks"
ruff check..............................Passed
ruff format.............................Failed
- hook id: ruff-format
- files were modified by this hook
1 file reformatted
1
The commit was not created.
2
See what the hook changed: git diff.
3
git add the files, commit again.
A hook that fixes your files fails the first commit; the second one passes.
The exact output depends on the versions and on the width of the terminal.


## Pagina 18 — 5 immagini/figure: guardare il PNG

From local checks to CI
Continuous Integration runs your checks automatically on a clean machine, for every push and pull request.
On your machine
pre-commit
•
Ruff checks
•
Fast feedback
On GitHub
GitHub Actions
•
The same checks, plus the tests and the analysis
•
An independent runner
push / PR
CI repeats the local checks and adds the rest.


## Pagina 19 — 5 immagini/figure: guardare il PNG

pre-commit or CI? Both, for different reasons
The same checks, run in two places. What changes is who can skip them, and what you can trust.
pre-commit
CI after the push
When, where
At git commit, on your machine
After git push or on the PR, on a clean 
machine
Can be skipped?
Yes: --no-verify, hook not installed
No, if you make it required to merge
What runs
Fast checks: Ruff, format, keys
Also the slow ones: tests, Bruno, Bandit, trivy
What it is for
Feedback in seconds, for you
The evidence the team decides on
pre-commit is for speed. CI is for trust.


## Pagina 20 — 8 immagini/figure: guardare il PNG

Who checks what?
Ruff
Style, unused imports, and the rules you 
select.
pre-commit
Runs the configured hooks, at commit time 
and in CI.
pytest, Bruno
The behaviour, as far as the tests describe it.
Bandit, pip-audit, trivy
Known weaknesses of code, libraries and 
images (Lab 9).
GitHub Actions
Runs everything on an independent runner.
You
The meaning of the change: is it what was 
asked, and is it safe?
All green does not prove the software is correct.


## Pagina 21 — 1 immagini/figure: guardare il PNG

Your turn: a workflow with an agent
1
Ruff
check and format
pyproject.toml
2
pre-commit
on every commit
.pre-commit-
config.yaml
3
AGENTS.md
rules for the agent
AGENTS.md
4
CI
one more job
ci.yml
5
Agent 
challenge
one change, 
reviewed
a pull request


## Pagina 22 — 2 immagini/figure: guardare il PNG

It's your turn! Task 1: Ruff
Task 1: check the code, and read what Ruff says
1
Install the tools and run the tests: they must pass before you touch anything.
pip install -r requirements-dev.txt
2
Run Ruff without changing anything. Read at least one finding: file, line, rule.
ruff check .
3
Ask Copilot Agent for a minimal fix: propose first, do not edit. Apply it, and read the diff.
4
Put the settings in pyproject.toml: Python version, the rules, the line length. Run ruff check .: it must pass.
Done when: pytest and ruff check pass, and you can explain the diff of the fix.


## Pagina 23 — 2 immagini/figure: guardare il PNG

It's your turn! Task 2: pre-commit
Task 2: the checks run on every commit, by themselves
1
Create .pre-commit-config.yaml with the two Ruff hooks. Pin rev to the same version as your Ruff.
ruff --version
2
Install the hook, once per clone.
pre-commit install
3
Run it on all files. Many files change: commit the config first, then the reformat alone.
pre-commit run --all-files
4
Break the format on purpose and commit: it is blocked. Review, git add, commit again.
Done when: a badly formatted commit is blocked, and a clean one goes through.


## Pagina 24 — 2 immagini/figure: guardare il PNG

It's your turn! Task 3: AGENTS.md
Task 3: give the agent the rules of your project
1
Ask Copilot to inspect the repository, read-only: "Inspect and plan; do not modify any files yet." What did it get wrong?
2
Write AGENTS.md at the root: the context, the rules, and the commands to run before finishing.
3
Add the rules of this application: what must never be weakened, what must never be touched, what to ask first. Think of Labs 8 to 11.
4
Open a new chat in Agent mode. Is AGENTS.md among its references? Does the answer quote your commands?
Done when: a new chat lists AGENTS.md, and quotes your commands when you ask what to run.


## Pagina 25 — 2 immagini/figure: guardare il PNG

It's your turn! Task 4: CI
Task 4: the same checks on GitHub, as one more job
1
Open your workflow .github/workflows/ci.yml. Do not change its jobs.
2
Add a new job quality: check out, set up Python 3.12, install requirements-dev.txt, run the hooks.
pre-commit run --all-files
3
Push a branch and open a Pull Request against main.
git switch -c feature/quality   # add, commit, push
4
Read the result in the Checks tab. Which jobs ran? Is quality there? (A push and a PR can start two runs.)
Done when: the job quality appears on your PR, and you can read its result.


## Pagina 26 — 4 immagini/figure: guardare il PNG

Where to read the result
All checks
CI / quality
Hooks: Ruff lint, Ruff format, private keys
CI / unit
Unit tests of the access code and of the operations
CI / security
Bandit, pip-audit, trivy (Lab 9)
CI / tests
Bruno on the whole application: one request failed
1
Open a check, then a step, to 
see its log.
2
Read the first error, not only 
the last line.
3
Fix, push again: CI runs again. 
The failing output is what you 
paste in your prompt.


## Pagina 27 — 1 immagini/figure: guardare il PNG

Prompts you can reuse
1  Plan (read-only)
Inspect the repository and propose a plan for <change>.
List every file and every service that must change, and the tests.
Do not modify any files yet.
2  Implement one step
Implement step 1 of the plan, with tests.
Keep the existing contracts and the security checks unchanged.
Run ruff and pytest, and show me the output.
3  Review
Review my diff for bugs, missing tests and unrelated changes.
Do not edit any files.
Replace <change>. Read the plan before the agent edits anything.


## Pagina 28 — 2 immagini/figure: guardare il PNG

It's your turn! Task 5: the agent challenge
Task 5: one small change, made with an agent, reviewed with evidence
New Feature: as a Math_user or All_user I can multiply two numbers: {"type": "mul", "arguments": [4, 5]} answers 200 with result 20.
Text_user gets 403 · wrong arguments get 400 · a product that is not a finite number (1e200 * 1e200, or two integers of 400 digits) gets 400, never 
500  the other operations keep working.
1
Write the tests first: unit tests (the good case, 403, wrong arguments, the edge cases) and one Bruno request, tests/bruno/calc/07 
(copy 01). Push: CI is red. Read why.
2
Ask the agent for a plan, read-only. Which services know the list of operations? Does the plan name all of them?
3
Let it do one small step; run ruff and pytest; read the diff against your AGENTS.md.
4
Open the PR and read every job. Green unit tests are not enough: what does each job test?
Done when: every job of the PR is green, and you can say what the agent changed and what you checked yourself.


## Pagina 29 — 2 immagini/figure: guardare il PNG

When CI is red: read it, then ask
The log of a failed job
tests/unit/test_api.py::test_invalid_input
E   assert 200 == 400
1 failed, 12 passed
quality: passed
unit: failed
Prompt for the agent
The job "unit" of my PR fails.
Failing output: <paste it here>
Explain the likely cause before editing.
Make the smallest change that satisfies
the requirement. Do not weaken or delete
the test. Run ruff and the tests again.
Review the diff
Push again
CI is green
A green PR is evidence from the CI job, not from the answer of the agent.


## Pagina 30 — 1 immagini/figure: guardare il PNG

Resources
Ruff
docs.astral.sh/ruff
pre-commit
pre-commit.com
GitHub Actions
docs.github.com/actions
VS Code: AI for your codebase
code.visualstudio.com/docs/agents/guides/customize-copilot-guide
Custom agents
code.visualstudio.com/docs/agent-customization/custom-agents
The AGENTS.md format
agents.md
Agents in VS Code (harnesses)
code.visualstudio.com/docs/agents/overview


## Pagina 31 — 3 immagini/figure: guardare il PNG

Lab take away
❑Instructions guide the agent, the harness limits it, checks verify its 
work.
❑Ruff and hooks make local checks repeatable.
❑CI repeats them on a clean machine, with the tests and the analysis.
❑A green CI is evidence, not proof: a person reads the diff.
❑When an agent joins the project, update the threat model.
AI generates. Tools verify. Engineers decide.


## Pagina 32 — 1 immagini/figure: guardare il PNG

If you are stuck
pre-commit: command not found
Activate the virtual environment, then pip install -r requirements-dev.txt.
Commit blocked: "files were modified"
Review the changes, git add them and commit again.
Ruff differs here and on GitHub
Same version in the rev of the hook and in requirements-dev.txt.
No run appears on GitHub
Are Actions enabled? Is the workflow in .github/workflows/ on the pushed branch?
The agent ignores AGENTS.md
In the root? Does your harness read it? Agent mode, new chat, references.
Unit tests pass, another job fails
Open that job and read its first error: it tests something the unit tests do not.
Read the first error, not the last. Ask a teacher or a neighbour.


## Pagina 33 — 1 immagini/figure: guardare il PNG

Possible solution: Ruff
pyproject.toml
# One configuration for developers, agents and CI.
[tool.ruff]
target-version = "py312"
line-length = 100
[tool.ruff.lint]
# Ruff's default rules, written explicitly
select = ["E4", "E7", "E9", "F"]
•
select: pycodestyle errors (E4, E7, E9) and Pyflakes (F): the default rules, 
visible.
•
line-length configures the formatter. The rule E501 (line too long) is 
not selected.
•
100 and not 88: the code already has long lines, so the first reformat is 
smaller.
•
On the application of Lab 11: one finding (an unused import in 
tests/unit/conftest.py), and ruff format changes 30 files.
•
More rules later: imports (I), bugbear (B), security (S, the same ideas as 
Bandit). In the tests S101 reports every assert: it needs an exception.


## Pagina 34 — 1 immagini/figure: guardare il PNG

Possible solution: pre-commit
.pre-commit-config.yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.17.3
    hooks:
      - id: ruff-check
      - id: ruff-format
  # A private key must never reach the repository
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v6.0.0
    hooks:
      - id: detect-private-key
•
rev: a tag, the same as ruff==0.17.3 in requirements-
dev.txt.
•
ruff-check before ruff-format.
•
detect-private-key looks at the files Git tracks: secrets/ is 
ignored, it protects against git add -f.
•
The first run on the Lab 11 code: 30 files reformatted, then 
Passed.
•
Commit that alone: Apply Ruff formatting.


## Pagina 35 — 1 immagini/figure: guardare il PNG

Possible solution: AGENTS.md (excerpt)
# Project instructions
## Context
- Python 3.12, Flask, pytest, Docker Compose. Services: gateway (published), auth (behind it), calc, string, history.
- Tests are in tests/; tests/unit/ runs without containers. THREAT_MODEL.md says what is protected and how.
## Rules
- Inspect and plan before editing. Make small, focused changes. Ask before adding a dependency.
- Preserve the existing HTTP contracts (paths, status codes, error codes), unless the task says otherwise.
- Never weaken a security control: authentication (401), roles (403), input validation, tokens, TLS.
  A new operation needs its role in ROLES_FOR (gateway) AND the check in the service.
- Never read, print, copy or commit anything in secrets/, .env or private keys.
- Do not delete, skip or weaken a test to make it pass. If a test looks wrong, say so.
## Validate before finishing
    ruff check .   ·   ruff format --check .   ·   python -m pytest tests/unit -q
•
The rules are those of Labs 8 to 11: what each lab protected, as things the agent must not undo.
•
The integration tests need the whole application: they are not in the list of commands, unless you ask for them.


## Pagina 36 — 1 immagini/figure: guardare il PNG

Details: the harness, one request at a time
What the harness does
1
Receives your prompt.
2
Builds the context: the prompt, the instructions (AGENTS.md), the files it 
read, the list of tools.
3
Calls the model.
4
Runs the tool calls the model asks for, after your approval where it is 
required.
5
Gives the results back to the model, and repeats until the task is done.
•
Same model, different harness: different tools, prompts and 
permissions, so a different behaviour.
•
Instructions are read by the harness. AGENTS.md is an open 
format that many harnesses read. Some use their own file too: 
.github/copilot-instructions.md for Copilot, CLAUDE.md for 
Claude Code.
•
Custom agents are a harness setting: the tools it can use, plus 
instructions.
•
The agent ignores a rule? Is the file in its context (the 
references)? Does it have the tool? Did you approve the action?
•
VS Code can run agents in different harnesses: tools, controls 
and the place of the files depend on the one you select.


## Pagina 37 — 1 immagini/figure: guardare il PNG

Possible solution: the job quality
.github/workflows/ci.yml (a new job)
quality:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Check out the repository
        uses: actions/checkout@v7
      - name: Set up Python
        uses: actions/setup-python@v7
        with:
          python-version: "3.12"
      - name: Install the developer tools
        run: pip install -r requirements-dev.txt
      - name: Same Ruff version in hook and requirements
        run: |
          version=$(ruff --version | cut -d' ' -f2)
          grep -q "rev: v$version$" .pre-commit-config.yaml
      - name: Hooks (Ruff lint, Ruff format, private keys)
        run: pre-commit run --all-files --show-diff-on-failure
•
A new job: the others (tests, unit, security, images) 
do not change.
•
Same hooks as on your machine, on a clean runner.
•
--show-diff-on-failure: you see what a hook 
would have changed.
•
The version check: two Ruff versions would give two 
different answers.
•
The check uses ruff --version: the command you 
used to pin the rev.


## Pagina 38 — 1 immagini/figure: guardare il PNG

Possible solution: one operation, four places
gateway/app.py
the role (ROLES_FOR), the validation, the range check, and 
which service gets it
calc/
the calculation, and the validation again (second layer)
history/app.py
the list of operations that can be saved
openapi, 
INTERNAL_APIS.md
the contracts of gateway, calc and history
gateway/app.py: the range check
def result_in_range(operation_type, arguments):
    first, second = arguments
    try:
        if operation_type == "add":
            value = first + second
        elif operation_type == "mul":
            value = first * second
        else:
            value = first / second
        return math.isfinite(value)
    except OverflowError:
        return False
•
isfinite is inside the try: 10**400 is a valid int, but math.isfinite raises OverflowError. It was a 500 in add too: the edge-case test found it.
•
The routing is a tuple: ("add", "mul", "div") goes to calc, the rest to string. Forget mul there, and it is sent to the wrong service.


## Pagina 39 — 3 immagini/figure: guardare il PNG

Possible solution: tests first, and what they miss
tests/unit/test_multiplication.py
def test_gateway_accepts_mul_and_sends_it_to_calc(
        gateway, keys):
    response = post(gateway, token(keys, ["Math_user"]),
                    {"type": "mul", "arguments": [4, 5]})
    assert response.status_code == 200
    assert gateway.calls == [gateway.CALC_URL + "/operations"]
@pytest.mark.parametrize("operation", ["add", "mul", "div"])
def test_a_huge_integer_is_a_400_not_a_crash(
        gateway, keys, operation):
    arguments = [10**400, 1 if operation == "div" else 10**400]
    ...
    assert response.status_code == 400
Unit tests, history replaced
green
Bruno calc/07 in CI
502 from the gateway
•
history refused mul: it has its own list. The unit tests replace 
history, so they cannot see it.
•
Only the test of the whole application (Bruno in CI) fails. This is 
why a green job is not a green PR.
•
The fix is one line in history/app.py, and a unit test of history.
•
tests/bruno/calc/07 calc mul 4x5.yml: a copy of 01 with 
mul. It tests the whole application.


## Pagina 40 — 3 immagini/figure: guardare il PNG

Possible solution: what CI shows on the PR
All checks
CI / quality
Hooks: Ruff lint, Ruff format, private keys
CI / unit
72 passed
CI / security
Bandit, pip-audit, trivy
CI / tests
calc/07 calc mul 4x5: expected 502 to equal 200
•
First push (tests only): unit is red, as it should be: the feature does not exist yet.
•
After the agent: unit and quality green, but tests red: the plan forgot a service.
•
After the fix: every job green. What the agent changed, and what you checked yourself, goes in the description of the PR.
A simplified sketch, not a screenshot of GitHub.
