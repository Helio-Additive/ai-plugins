use std::{collections::BTreeMap, env, fs, path::PathBuf};

fn main() {
    let root = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap());
    let skills = root.join("plugins/slicing/skills");
    println!("cargo::rerun-if-changed=plugins/slicing/skills");

    // Generate only the index. Rust embeds the original Markdown-compatible MDX.
    let mut entries = BTreeMap::new();
    for entry in fs::read_dir(skills).unwrap() {
        let path = entry.unwrap().path().join("SKILL.mdx");
        let source =
            fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
        let normalized = source.replace("\r\n", "\n");
        let (yaml, body) = normalized
            .strip_prefix("---\n")
            .and_then(|s| s.split_once("\n---\n"))
            .unwrap_or_else(|| panic!("Missing frontmatter in {}", path.display()));
        let meta: serde_yaml_ng::Value =
            serde_yaml_ng::from_str(yaml).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
        let field = |key: &str| {
            meta[key]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| panic!("Missing {key} in {}", path.display()))
        };
        let name = field("name");
        let description = field("description");
        assert!(
            name.len() <= 64
                && name.split('-').all(|part| !part.is_empty()
                    && part
                        .bytes()
                        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())),
            "Invalid skill name: {name}"
        );
        assert!(!body.trim().is_empty(), "Empty skill: {name}");
        let item = format!(
            "Skill {{ name: {name:?}, description: {description:?}, bytes: include_bytes!({path:?}) }},\n"
        );
        assert!(
            entries.insert(name.to_owned(), item).is_none(),
            "Duplicate skill: {name}"
        );
    }
    assert!(!entries.is_empty(), "No Slicing skills found");
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    fs::write(
        out.join("slicing.rs"),
        format!("&[\n{}]", entries.into_values().collect::<String>()),
    )
    .unwrap();
}
