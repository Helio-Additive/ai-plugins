//! Embedded Helio skills for MCP servers and their build scripts.

use std::{fs, io, path::Path};

/// A SKILL.md document and its YAML metadata.
#[derive(Debug)]
#[non_exhaustive]
pub struct Skill {
    pub name: &'static str,
    pub description: &'static str,
    /// Complete UTF-8 document, including frontmatter.
    pub bytes: &'static [u8],
}

/// Slicing skills in canonical name order.
pub static SLICING: &[Skill] = include!(concat!(env!("OUT_DIR"), "/slicing.rs"));

/// Write each selected skill to `root/<name>/SKILL.md` in a trusted directory.
/// Replaces matching files and leaves unrelated files and obsolete skills alone.
pub fn write_skills<'a>(
    root: impl AsRef<Path>,
    skills: impl IntoIterator<Item = &'a Skill>,
) -> io::Result<()> {
    for skill in skills {
        let directory = root.as_ref().join(skill.name);
        fs::create_dir_all(&directory)?;
        fs::write(directory.join("SKILL.md"), skill.bytes)?;
    }
    Ok(())
}
