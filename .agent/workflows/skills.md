---
description: Use a specific skill from the skills library - invoke with /skills or when user mentions "use skill", "pakai skill", etc.
---

# Skills Library

Skills extend Claude's capabilities with specialized knowledge, workflows, and tools.

**Location:** `C:\Users\apriani\.gemini\skills\`

## Quick Usage

1. User says "use skill X" or "/skills X" → Read the skill.md file
2. Apply the instructions from the skill
3. Follow the skill's workflow precisely

## Available Skills (42 total)

### 🛠️ Development & Debugging
| Skill | When to Use |
|-------|-------------|
| `systematic-debugging` | Any bug, test failure, or unexpected behavior |
| `root-cause-tracing` | Deep stack trace errors, tracing data flow |
| `test-driven-development` | Writing tests before code |
| `testing-anti-patterns` | Avoiding common testing mistakes |
| `webapp-testing` | Testing web applications |
| `testing-skills-with-subagents` | Testing skills using subagents |

### 🎨 Frontend & Design
| Skill | When to Use |
|-------|-------------|
| `frontend-design` | Building production-grade UI with distinctive aesthetics |
| `frontend-ui-animator` | Adding animations and micro-interactions |
| `frontend-ui-integration` | Integrating UI components |
| `canvas-design` | Canvas-based designs |
| `theme-factory` | Creating custom themes |
| `shadcn-management` | Shadcn/UI component management |
| `algorithmic-art` | Generative/algorithmic artwork |

### 🏗️ Architecture & Backend
| Skill | When to Use |
|-------|-------------|
| `backend-dev` | Backend development patterns |
| `rsc-data-optimizer` | React Server Components optimization |
| `defense-in-depth` | Multi-layer validation and security |
| `mcp-builder` | Building MCP servers |

### 📝 Planning & Documentation
| Skill | When to Use |
|-------|-------------|
| `writing-plans` | Creating implementation plans |
| `executing-plans` | Following through on plans |
| `brainstorming` | Generating ideas |
| `product-management` | Product planning and roadmaps |
| `agents-md-generator` | Creating AGENTS.md files |
| `document-skills` | Documentation best practices |
| `brand-guidelines` | Brand consistency |

### 🔄 Git & Code Review
| Skill | When to Use |
|-------|-------------|
| `finishing-a-development-branch` | Wrapping up feature branches |
| `using-git-worktrees` | Managing git worktrees |
| `receiving-code-review` | Handling review feedback |
| `requesting-code-review` | Preparing code for review |

### 🤖 Agent & Automation
| Skill | When to Use |
|-------|-------------|
| `skill-creator` | Creating new skills |
| `writing-skills` | Best practices for skill writing |
| `sharing-skills` | Distributing skills |
| `dispatching-parallel-agents` | Running parallel subagents |
| `subagent-driven-development` | Using subagents for development |
| `browser` | Browser automation |
| `condition-based-waiting` | Smart waiting strategies |
| `using-superpowers` | Special agent capabilities |
| `verification-before-completion` | Verifying work before finishing |

### 📦 Utilities
| Skill | When to Use |
|-------|-------------|
| `web-artifacts-builder` | Building web artifacts |
| `slack-gif-creator` | Creating Slack GIFs |
| `task-generator` | Generating tasks |
| `internal-comms` | Internal communication templates |
| `template-skill` | Template for creating new skills |

## How to Use a Skill

// turbo
1. Read the skill file:
   ```
   view_file C:\Users\apriani\.gemini\skills\<skill-name>\skill.md
   ```

2. Apply the skill's instructions to your current task

3. If skill has `references/` or `scripts/`, read those as needed

## Common Triggers

When user says:
- "pakai skill debugging" → Use `systematic-debugging`
- "use frontend skill" → Use `frontend-design`
- "help me plan" → Use `writing-plans`
- "create a skill" → Use `skill-creator`
- "fix this bug" → Use `systematic-debugging`
- "make it beautiful" → Use `frontend-design`
- "test this" → Use `test-driven-development`
