//! Embedded Helio skills for MCP servers and their build scripts.

use std::{fs, io, path::Path};

/// Production plugin bundles.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum Plugin {
    Slicing,
    Dragon,
    Scripting,
}

/// Platform used to render the plugin.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum Target {
    Anthropic,
    Codex,
    OpenAi,
    KimiChina,
    KimiGlobal,
}

/// An auxiliary file relative to the skill directory.
#[derive(Debug)]
pub struct SkillFile {
    pub path: &'static str,
    pub bytes: &'static [u8],
}

/// A SKILL.md document and its YAML metadata.
#[derive(Debug)]
#[non_exhaustive]
pub struct Skill {
    pub name: &'static str,
    pub description: &'static str,
    /// Complete UTF-8 document, including frontmatter.
    pub bytes: &'static [u8],
    pub auxiliary: &'static [SkillFile],
}

/// Rendered skills in canonical name order.
pub fn skills(plugin: Plugin, target: Target) -> &'static [Skill] {
    include!(concat!(env!("OUT_DIR"), "/skills.rs"))
}

/// Write complete skill trees under `root/<name>/` in a trusted directory.
/// Replaces matching files and leaves unrelated files and obsolete skills alone.
pub fn write_skills<'a>(
    root: impl AsRef<Path>,
    skills: impl IntoIterator<Item = &'a Skill>,
) -> io::Result<()> {
    for skill in skills {
        let directory = root.as_ref().join(skill.name);
        fs::create_dir_all(&directory)?;
        fs::write(directory.join("SKILL.md"), skill.bytes)?;
        for file in skill.auxiliary {
            let path = directory.join(file.path);
            fs::create_dir_all(path.parent().unwrap())?;
            fs::write(path, file.bytes)?;
        }
    }
    Ok(())
}
