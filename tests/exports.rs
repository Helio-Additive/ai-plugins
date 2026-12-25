use ai_plugins::{Plugin, Target, skills, write_skills};
use std::{collections::BTreeMap, fs, path::Path};

fn files(root: &Path) -> BTreeMap<std::path::PathBuf, Vec<u8>> {
    let mut result = BTreeMap::new();
    for entry in fs::read_dir(root).unwrap() {
        let entry = entry.unwrap();
        if entry.path().is_dir() {
            for (path, bytes) in files(&entry.path()) {
                result.insert(entry.path().strip_prefix(root).unwrap().join(path), bytes);
            }
        } else {
            result.insert(entry.file_name().into(), fs::read(entry.path()).unwrap());
        }
    }
    result
}

#[test]
fn exports_complete_rendered_trees_under_frontmatter_names() {
    for (plugin, folder) in [
        (Plugin::Slicing, "slicing"),
        (Plugin::Dragon, "dragon"),
        (Plugin::Scripting, "scripting"),
    ] {
        for (target, platform) in [
            (Target::Anthropic, "anthropic"),
            (Target::Codex, "codex"),
            (Target::OpenAi, "openai"),
            (Target::KimiChina, "kimi-china"),
            (Target::KimiGlobal, "kimi-global"),
        ] {
            let bundle = skills(plugin, target);
            let output = tempfile::tempdir().unwrap();
            write_skills(output.path(), bundle).unwrap();
            let source = format!("plugins/{folder}/_generated/{platform}/skills");
            let entries = fs::read_dir(source)
                .unwrap()
                .map(Result::unwrap)
                .filter(|entry| entry.path().is_dir())
                .collect::<Vec<_>>();
            assert_eq!(entries.len(), bundle.len());
            assert_eq!(fs::read_dir(output.path()).unwrap().count(), bundle.len());
            for entry in entries {
                let dir = entry.path();
                let document = fs::read_to_string(dir.join("SKILL.md")).unwrap();
                let normalized = document.replace("\r\n", "\n");
                let (header, body) = normalized
                    .strip_prefix("---\n")
                    .unwrap()
                    .split_once("\n---\n")
                    .unwrap();
                let meta: serde_yaml_ng::Value = serde_yaml_ng::from_str(header).unwrap();
                let name = meta["name"].as_str().unwrap();
                let skill = bundle.iter().find(|s| s.name == name).unwrap();
                assert_eq!(skill.bytes, document.as_bytes());
                assert_eq!(meta["description"].as_str(), Some(skill.description));
                assert!(!skill.description.trim().is_empty());
                assert!(!body.trim().is_empty());
                let mut expected = files(&dir);
                expected.retain(|path, _| path.file_name().unwrap() != ".DS_Store");
                assert_eq!(
                    expected,
                    files(&output.path().join(name)),
                    "{source_label}/{name}",
                    source_label = dir.display()
                );
            }
        }
    }
}

#[test]
fn slicing_names_and_subset_writes() {
    let slicing = skills(Plugin::Slicing, Target::Anthropic);
    assert_eq!(
        slicing.iter().map(|s| s.name).collect::<Vec<_>>(),
        [
            "check-helio-slice",
            "configure-helio-slice-settings",
            "create-helio-slice",
            "gcode-timing",
            "get-helio-slice-output",
            "helio-slicing-tools",
        ]
    );
    let root = tempfile::tempdir().unwrap();
    write_skills(
        root.path(),
        slicing.iter().filter(|s| s.name == "gcode-timing"),
    )
    .unwrap();
    assert_eq!(fs::read_dir(root.path()).unwrap().count(), 1);
    let file = root.path().join("gcode-timing/SKILL.md");
    assert!(file.is_file());
    assert!(write_skills(file, slicing).is_err());
}
